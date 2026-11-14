import { useState, type ChangeEvent, type DragEvent } from 'react'
import { toast } from 'sonner'
import { useCvUploadQueue } from '@/presentation/provider/cv-upload/CvUploadQueueContext'
import { recruitmentSessionsApi, type RecruitmentSession } from '@/infrastructure/services/recruitmentSessionsApi'
import { useEffect } from 'react'

interface UploadCvModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  sessionId?: string
}

export default function UploadCvModal({
  isOpen,
  onClose,
  onSuccess,
  sessionId: propSessionId,
}: UploadCvModalProps) {
  const { enqueueFiles } = useCvUploadQueue()
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>(propSessionId || '')
  const [loadingSessions, setLoadingSessions] = useState(false)

  useEffect(() => {
    if (propSessionId) {
      setSelectedSessionId(propSessionId)
    }
  }, [propSessionId])

  useEffect(() => {
    if (!isOpen || propSessionId) return
    let active = true
    setLoadingSessions(true)
    recruitmentSessionsApi
      .list({ status: 'OPEN', page_size: 100 })
      .then((res) => {
        if (!active) return
        const openSessions = res.items || []
        setSessions(openSessions)
        if (openSessions.length > 0 && !selectedSessionId) {
          setSelectedSessionId(openSessions[0].id)
        }
      })
      .catch(() => {
        // ignore error
      })
      .finally(() => {
        if (active) setLoadingSessions(false)
      })
    return () => {
      active = false
    }
  }, [isOpen, propSessionId])

  if (!isOpen) return null

  const validateFiles = (files: FileList | File[]): File[] => {
    const valid: File[] = []

    Array.from(files).forEach((file) => {
      const lowerName = file.name.toLowerCase()
      const isPdf =
        file.type === 'application/pdf' || lowerName.endsWith('.pdf')
      const isDocx =
        file.type ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        file.type === 'application/msword' ||
        lowerName.endsWith('.docx')
      const isImage =
        file.type.startsWith('image/') ||
        lowerName.endsWith('.png') ||
        lowerName.endsWith('.jpg') ||
        lowerName.endsWith('.jpeg') ||
        lowerName.endsWith('.webp')

      if (!isPdf && !isDocx && !isImage) {
        toast.error(
          `"${file.name}" không hợp lệ. Chỉ hỗ trợ định dạng PDF, DOCX và ảnh (PNG, JPG, WEBP)!`,
        )
        return
      }

      if (file.size > 10 * 1024 * 1024) {
        toast.error(`"${file.name}" vượt quá 10MB!`)
        return
      }

      // Tránh trùng file trong danh sách đang chọn
      if (
        !selectedFiles.some((f) => f.name === file.name && f.size === file.size)
      ) {
        valid.push(file)
      }
    })

    return valid
  }

  const handleFileDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const valid = validateFiles(e.dataTransfer.files)
      if (valid.length > 0) {
        setSelectedFiles((prev) => [...prev, ...valid])
      }
    }
  }

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const valid = validateFiles(e.target.files)
      if (valid.length > 0) {
        setSelectedFiles((prev) => [...prev, ...valid])
      }
      // Reset input value để cho phép chọn lại cùng file nếu muốn
      e.target.value = ''
    }
  }

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleStartUpload = () => {
    const targetSessionId = propSessionId || selectedSessionId
    if (!targetSessionId) {
      toast.error('Vui lòng chọn phiên tuyển dụng tiếp nhận CV!')
      return
    }

    if (selectedFiles.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 file PDF hoặc DOCX để tải lên')
      return
    }

    // Đẩy danh sách file vào hàng đợi nền cùng mã phiên tuyển dụng
    enqueueFiles(selectedFiles, targetSessionId)

    toast.success(
      `Đã thêm ${selectedFiles.length} tệp vào tiến trình xử lý nền thành công!`,
    )

    setSelectedFiles([])
    onSuccess?.()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm transition-opacity p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/90 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl transition-all text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#222E42] bg-slate-50/50 dark:bg-[#101725] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Tải lên CV
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hỗ trợ chọn và xử lý nhiều tệp PDF, DOCX ở nền
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-600 dark:hover:text-slate-200 transition"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Chọn Phiên tuyển dụng */}
          {!propSessionId && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Phiên tuyển dụng tiếp nhận CV <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none"
                disabled={loadingSessions}
              >
                <option value="">
                  {loadingSessions
                    ? '-- Đang tải danh sách phiên tuyển dụng... --'
                    : '-- Chọn phiên tuyển dụng --'}
                </option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.jd_role || 'Phiên tuyển dụng'} {s.jd_level ? `(${s.jd_level})` : ''} - {s.intake_code || s.id.slice(0, 8)}
                  </option>
                ))}
              </select>
              {sessions.length === 0 && !loadingSessions && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                  Chưa có phiên tuyển dụng nào đang mở (OPEN). Vui lòng tạo hoặc mở phiên tuyển dụng trước khi tải lên CV.
                </p>
              )}
            </div>
          )}

          {/* Drag & Drop Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleFileDrop}
            className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 scale-[0.99]'
                : 'border-slate-200 dark:border-[#222E42] bg-slate-50/50 dark:bg-[#0E1522] hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50/10'
            }`}
          >
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp"
              onChange={handleFileSelect}
              className="absolute inset-0 cursor-pointer opacity-0"
              id="cv-file-input"
            />

            <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-sm">
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Kéo thả các file CV vào đây, hoặc{' '}
              <span className="text-blue-600 underline underline-offset-2">
                chọn file từ máy tính
              </span>
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-blue-100/70 dark:bg-blue-950/60 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                Định dạng PDF, DOCX, Ảnh
              </span>
              <span className="text-xs text-slate-400">
                Tối đa 10MB/tệp · Hỗ trợ OCR
              </span>
            </div>
          </div>

          {/* Danh sách các file đã chọn */}
          {selectedFiles.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tệp đã chọn ({selectedFiles.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedFiles([])}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Xóa tất cả
                </button>
              </div>

              <div className="max-h-[180px] overflow-y-auto space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-[#222E42] rounded-xl p-2 bg-slate-50/50 dark:bg-[#131926]">
                {selectedFiles.map((file, idx) => {
                  const isDocx = file.name.toLowerCase().endsWith('.docx')
                  return (
                    <div
                      key={`${file.name}_${file.size}_${idx}`}
                      className="flex items-center justify-between pt-1.5 first:pt-0"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded text-[10px] font-bold ${
                            isDocx
                              ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {isDocx ? 'DOCX' : 'PDF'}
                        </span>
                        <div className="min-w-0">
                          <p
                            className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200"
                            title={file.name}
                          >
                            {file.name}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {(file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600 transition"
                        title="Gỡ tệp này"
                      >
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-[#222E42] bg-slate-50/50 dark:bg-[#101725] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white transition"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleStartUpload}
            disabled={selectedFiles.length === 0}
            className="flex items-center gap-2 rounded-xl bg-[#059669] hover:bg-[#047857] active:bg-[#047857] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            <span>
              Tải lên{' '}
              {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''} ở
              nền
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
