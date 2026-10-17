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
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import { queryClient } from '@/presentation/provider/integrations/tanstack-query/root-provider'
import { toast } from 'sonner'

export const DEFAULT_TENANT_ID = '9d8c7b6a-5f4e-3d2c-1b0a-987654321000'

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
  tenantId: string
  status: UploadTaskStatus
  uploadProgress: number // 0 - 100
  errorMessage?: string
  createdAt: number
  completedAt?: number
  retryCount: number
}

interface CvUploadQueueContextType {
  tasks: UploadTaskItem[]
  enqueueFiles: (files: File[], tenantId?: string) => string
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

export function CvUploadQueueProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<UploadTaskItem[]>([])
  const [isTrackerOpen, setIsTrackerOpen] = useState(false)
  const [isTrackerCollapsed, setIsTrackerCollapsed] = useState(false)

  // Lưu active worker IDs để tránh trigger song song quá giới hạn
  const activeTaskIdsRef = useRef<Set<string>>(new Set())

  // Cập nhật 1 task trong state
  const updateTask = useCallback(
    (id: string, updates: Partial<UploadTaskItem>) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...updates } : t)),
      )
    },
    [],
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

      const axiosInstance = HttpClient.getAxiosInstance()
      const formData = new FormData()
      formData.append('file', task.file)

      const endpoint = `${Endpoints.CV.UPLOAD}?tenant_id=${task.tenantId}`

      try {
        await axiosInstance.post(endpoint, formData, {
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

        // Thành công: chuyển trạng thái completed
        updateTask(task.id, {
          status: 'completed',
          uploadProgress: 100,
          completedAt: Date.now(),
        })

        // Tự động làm mới danh sách CV trên toàn ứng dụng qua React Query cache
        queryClient.invalidateQueries({
          predicate: (query) => {
            const key = query.queryKey?.[0]
            return typeof key === 'string' && key.includes(Endpoints.CV.FILTER)
          },
        })

        toast.success(`CV ${task.fileName} đã được xử lý thành công!`)
      } catch (err: any) {
        const errorDetail =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.message ||
          'Không thể xử lý tệp CV này.'
        const readableMsg =
          typeof errorDetail === 'string'
            ? errorDetail
            : JSON.stringify(errorDetail)

        updateTask(task.id, {
          status: 'failed',
          errorMessage: readableMsg,
        })

        toast.error(`Lỗi khi xử lý ${task.fileName}: ${readableMsg}`)
      } finally {
        activeTaskIdsRef.current.delete(task.id)
      }
    },
    [updateTask],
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
  const enqueueFiles = useCallback(
    (files: File[], tenantId: string = DEFAULT_TENANT_ID) => {
      const batchId = `batch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
      const newTasks: UploadTaskItem[] = files.map((file, idx) => ({
        id: `task_${batchId}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
        batchId,
        file,
        fileName: file.name,
        fileSize: file.size,
        tenantId,
        status: 'queued',
        uploadProgress: 0,
        createdAt: Date.now(),
        retryCount: 0,
      }))

      setTasks((prev) => [...prev, ...newTasks])
      setIsTrackerOpen(true)
      setIsTrackerCollapsed(false)

      return batchId
    },
    [],
  )

  // Thử lại một tác vụ thất bại
  const retryTask = useCallback(
    (taskId: string) => {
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
    },
    [],
  )

  // Xóa một tác vụ khỏi danh sách
  const removeTask = useCallback((taskId: string) => {
    activeTaskIdsRef.current.delete(taskId)
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
  }, [])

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

export function useCvUploadQueue() {
  const context = useContext(CvUploadQueueContext)
  if (!context) {
    throw new Error(
      'useCvUploadQueue phải được sử dụng bên trong CvUploadQueueProvider',
    )
  }
  return context
}
