import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AxiosProgressEvent } from 'axios'
import { cvApi } from '@/infrastructure/services/cvApi'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'

export type UploadTaskStatus =
  | 'queued' // Đang chờ trong hàng đợi
  | 'uploading' // Đang tải tệp lên máy chủ (0 - 100% byte)
  | 'processing' // Đang xử lý CV / AI trích xuất tại máy chủ
  | 'completed' // Đã hoàn tất thành công
  | 'failed' // Thất bại

export interface UploadTaskItem {
  id: string
  batchId: string
  file: File
  fileName: string
  fileSize: number
  status: UploadTaskStatus
  uploadProgress: number // 0 - 100
  errorMessage?: string
  createdAt: number
  completedAt?: number
  retryCount: number
  recruitmentSessionId?: string
}

interface CvUploadQueueContextType {
  tasks: UploadTaskItem[]
  enqueueFiles: (files: File[], recruitmentSessionId?: string) => string
  retryTask: (taskId: string) => void
  removeTask: (taskId: string) => void
  clearCompleted: () => void
  isTrackerOpen: boolean
  setIsTrackerOpen: (open: boolean) => void
  isTrackerCollapsed: boolean
  setIsTrackerCollapsed: (collapsed: boolean) => void
  stats: {
    total: number
    queued: number
    uploading: number
    processing: number
    completed: number
    failed: number
    hasActiveTasks: boolean
  }
}

const CvUploadQueueContext = createContext<CvUploadQueueContextType | null>(
  null,
)

const MAX_CONCURRENT_UPLOADS = 2
const EXTRACTION_POLL_INTERVAL_MS = 3000
const EXTRACTION_POLL_MAX_ATTEMPTS = 60

function notifyExtractionCompleted(fileName: string) {
  toast.success(
    <>
      Hồ sơ {fileName} đã được trích xuất thông tin thành công.
      <br />
      Vui lòng tải lại danh sách.
    </>,
    { duration: 5000 },
  )
}

export function CvUploadQueueProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<UploadTaskItem[]>([])
  const [isTrackerOpen, setIsTrackerOpen] = useState(false)
  const [isTrackerCollapsed, setIsTrackerCollapsed] = useState(false)

  // Lưu active worker IDs để tránh trigger song song quá giới hạn
  const activeTaskIdsRef = useRef<Set<string>>(new Set())
  // Lưu timer polling trạng thái extract theo taskId để cleanup khi xong/hủy/unmount
  const pollTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  )
  const mountedRef = useRef(true)

  const clearPollTimer = useCallback((taskId: string) => {
    const timer = pollTimersRef.current.get(taskId)
    if (timer) {
      clearTimeout(timer)
      pollTimersRef.current.delete(taskId)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const timers = pollTimersRef.current
    return () => {
      mountedRef.current = false
      for (const timer of timers.values()) {
        clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  // Cập nhật 1 task trong state
  const updateTask = useCallback(
    (id: string, updates: Partial<UploadTaskItem>) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...updates } : t)),
      )
    },
    [],
  )

  // Theo dõi trạng thái trích xuất nền chỉ cho đúng file đang tải trực tiếp
  const startExtractionPolling = useCallback(
    (taskId: string, fileName: string, cvFileId: string) => {
      clearPollTimer(taskId)
      let attempts = 0

      const poll = async () => {
        if (!mountedRef.current) return
        attempts += 1

        try {
          const statusRes = await cvApi.getExtractionStatus(cvFileId)
          if (!mountedRef.current) return

          const status = (statusRes?.processing_status || '').toUpperCase()
          if (status === 'COMPLETED') {
            clearPollTimer(taskId)
            updateTask(taskId, {
              status: 'completed',
              uploadProgress: 100,
              completedAt: Date.now(),
            })
            notifyExtractionCompleted(fileName)
            return
          }

          if (status === 'REVIEW_REQUIRED') {
            clearPollTimer(taskId)
            updateTask(taskId, {
              status: 'completed',
              uploadProgress: 100,
              completedAt: Date.now(),
            })
            toast.warning(`Hồ sơ ${fileName} cần kiểm tra nội dung OCR.`, {
              duration: 5000,
            })
            return
          }

          if (status === 'FAILED') {
            clearPollTimer(taskId)
            const errMsg =
              statusRes?.report?.error?.message ||
              'Không thể trích xuất thông tin CV.'
            updateTask(taskId, {
              status: 'failed',
              errorMessage: errMsg,
            })
            toast.error(`Trích xuất hồ sơ ${fileName} thất bại.`, {
              duration: 5000,
            })
            return
          }
        } catch (err: unknown) {
          const httpStatus = (err as { response?: { status?: number } })
            ?.response?.status
          if (httpStatus === 403 || httpStatus === 404) {
            clearPollTimer(taskId)
            return
          }
        }

        if (attempts >= EXTRACTION_POLL_MAX_ATTEMPTS || !mountedRef.current) {
          clearPollTimer(taskId)
          return
        }

        const timer = setTimeout(() => {
          void poll()
        }, EXTRACTION_POLL_INTERVAL_MS)
        pollTimersRef.current.set(taskId, timer)
      }

      const initialTimer = setTimeout(() => {
        void poll()
      }, EXTRACTION_POLL_INTERVAL_MS)
      pollTimersRef.current.set(taskId, initialTimer)
    },
    [clearPollTimer, updateTask],
  )

  // Thực thi 1 task cụ thể
  const executeTask = useCallback(
    async (task: UploadTaskItem) => {
      activeTaskIdsRef.current.add(task.id)
      updateTask(task.id, {
        status: 'uploading',
        uploadProgress: 0,
        errorMessage: undefined,
      })

      try {
        const uploadRes = await cvApi.upload(task.file, {
          recruitmentSessionId: task.recruitmentSessionId,
          onUploadProgress: (progressEvent: AxiosProgressEvent) => {
            const total = progressEvent.total || task.fileSize
            const progress = total
              ? Math.min(100, Math.round((progressEvent.loaded * 100) / total))
              : 0

            // Nếu đạt 100% byte, chuyển ngay sang trạng thái "processing" (AI trích xuất)
            if (progress >= 100) {
              updateTask(task.id, {
                uploadProgress: 100,
                status: 'processing',
              })
            } else {
              updateTask(task.id, {
                uploadProgress: progress,
                status: 'uploading',
              })
            }
          },
        })

        const cvFileId = uploadRes?.data?.cv_file?.id
        const initialStatus = (
          uploadRes?.data?.cv_file?.processing_status || ''
        ).toUpperCase()

        if (initialStatus === 'COMPLETED') {
          updateTask(task.id, {
            status: 'completed',
            uploadProgress: 100,
            completedAt: Date.now(),
          })
          notifyExtractionCompleted(task.fileName)
        } else if (initialStatus === 'REVIEW_REQUIRED') {
          updateTask(task.id, {
            status: 'completed',
            uploadProgress: 100,
            completedAt: Date.now(),
          })
          toast.warning(`Hồ sơ ${task.fileName} cần kiểm tra nội dung OCR.`, {
            duration: 5000,
          })
        } else if (initialStatus === 'FAILED') {
          updateTask(task.id, {
            status: 'failed',
            errorMessage: 'Không thể trích xuất thông tin CV.',
          })
          toast.error(`Trích xuất hồ sơ ${task.fileName} thất bại.`, {
            duration: 5000,
          })
        } else if (cvFileId) {
          // Giữ trạng thái processing và chỉ poll cho đúng CV vừa tải trực tiếp
          updateTask(task.id, {
            status: 'processing',
            uploadProgress: 100,
          })
          startExtractionPolling(task.id, task.fileName, cvFileId)
        } else {
          updateTask(task.id, {
            status: 'completed',
            uploadProgress: 100,
            completedAt: Date.now(),
          })
          toast.success(`CV ${task.fileName} đã được tải thành công!`)
        }
      } catch (err: unknown) {
        const readableMsg = extractApiErrorMessage(
          err,
          'Không thể xử lý tệp CV này.',
        )

        updateTask(task.id, {
          status: 'failed',
          errorMessage: readableMsg,
        })

        toast.error(`Lỗi khi xử lý ${task.fileName}: ${readableMsg}`)
      } finally {
        activeTaskIdsRef.current.delete(task.id)
      }
    },
    [startExtractionPolling, updateTask],
  )

  // Điều phối hàng đợi (Worker scheduler)
  useEffect(() => {
    const runningCount = activeTaskIdsRef.current.size
    if (runningCount >= MAX_CONCURRENT_UPLOADS) return

    // Tìm các task đang queued chưa chạy
    const nextTask = tasks.find(
      (t) => t.status === 'queued' && !activeTaskIdsRef.current.has(t.id),
    )

    if (nextTask) {
      executeTask(nextTask)
    }
  }, [tasks, executeTask])

  // Thêm nhiều file vào hàng đợi
  const enqueueFiles = useCallback((files: File[], recruitmentSessionId?: string) => {
    const batchId = `batch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    const newTasks: UploadTaskItem[] = files.map((file, idx) => ({
      id: `task_${batchId}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
      batchId,
      file,
      fileName: file.name,
      fileSize: file.size,
      status: 'queued',
      uploadProgress: 0,
      createdAt: Date.now(),
      retryCount: 0,
      recruitmentSessionId,
    }))

    setTasks((prev) => [...prev, ...newTasks])
    setIsTrackerOpen(true)
    setIsTrackerCollapsed(false)

    return batchId
  }, [])

  // Thử lại một tác vụ thất bại
  const retryTask = useCallback((taskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'queued',
              uploadProgress: 0,
              errorMessage: undefined,
              retryCount: t.retryCount + 1,
            }
          : t,
      ),
    )
  }, [])

  // Xóa một tác vụ khỏi danh sách
  const removeTask = useCallback(
    (taskId: string) => {
      clearPollTimer(taskId)
      activeTaskIdsRef.current.delete(taskId)
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
    },
    [clearPollTimer],
  )

  // Xóa toàn bộ tác vụ đã hoàn tất
  const clearCompleted = useCallback(() => {
    setTasks((prev) => prev.filter((t) => t.status !== 'completed'))
  }, [])

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = tasks.length
    const queued = tasks.filter((t) => t.status === 'queued').length
    const uploading = tasks.filter((t) => t.status === 'uploading').length
    const processing = tasks.filter((t) => t.status === 'processing').length
    const completed = tasks.filter((t) => t.status === 'completed').length
    const failed = tasks.filter((t) => t.status === 'failed').length
    const hasActiveTasks = queued + uploading + processing > 0

    return {
      total,
      queued,
      uploading,
      processing,
      completed,
      failed,
      hasActiveTasks,
    }
  }, [tasks])

  const value = useMemo(
    () => ({
      tasks,
      enqueueFiles,
      retryTask,
      removeTask,
      clearCompleted,
      isTrackerOpen,
      setIsTrackerOpen,
      isTrackerCollapsed,
      setIsTrackerCollapsed,
      stats,
    }),
    [
      tasks,
      enqueueFiles,
      retryTask,
      removeTask,
      clearCompleted,
      isTrackerOpen,
      isTrackerCollapsed,
      stats,
    ],
  )

  return (
    <CvUploadQueueContext.Provider value={value}>
      {children}
    </CvUploadQueueContext.Provider>
  )
}

const defaultQueueContext: CvUploadQueueContextType = {
  tasks: [],
  enqueueFiles: () => '',
  retryTask: () => {},
  removeTask: () => {},
  clearCompleted: () => {},
  isTrackerOpen: false,
  setIsTrackerOpen: () => {},
  isTrackerCollapsed: false,
  setIsTrackerCollapsed: () => {},
  stats: {
    total: 0,
    queued: 0,
    uploading: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    hasActiveTasks: false,
  },
}

export function useCvUploadQueue() {
  const context = useContext(CvUploadQueueContext)
  if (!context) {
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.warn(
        '[useCvUploadQueue] Context not found. Make sure CvUploadQueueProvider is mounted in the component tree.',
      )
    }
    return defaultQueueContext
  }
  return context
}
