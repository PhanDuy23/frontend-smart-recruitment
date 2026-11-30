import { useState, useEffect, type FC } from 'react'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

export interface ChangeCvStatusModalProps {
  isOpen: boolean
  onClose: () => void
  cvs: CVDetail[]
  onSuccess?: () => void
  onCustomUpdate?: (cvId: string, status: CvStatus) => Promise<void>
  onPassCv?: (cv: CVDetail) => boolean | void | Promise<boolean | void>
}

export const CV_STATUS_OPTIONS: {
  value: CvStatus
  label: string
  description?: string
}[] = [
  { value: 'active', label: 'Đang xử lý / Tiếp nhận' },
  { value: 'cv_passed', label: 'Đạt vòng CV' },
  { value: 'cv_failed', label: 'Không đạt vòng CV' },
  { value: 'interview_passed', label: 'Đạt phỏng vấn' },
  { value: 'interview_failed', label: 'Không đạt phỏng vấn' },
  { value: 'archived', label: 'Lưu trữ' },
  { value: 'draft', label: 'Bản nháp' },
]

export const ChangeCvStatusModal: FC<ChangeCvStatusModalProps> = ({
  isOpen,
  onClose,
  cvs,
  onSuccess,
  onCustomUpdate,
  onPassCv,
}) => {
  const { cvRepository } = useRepository()
  const [selectedStatus, setSelectedStatus] = useState<CvStatus>('active')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync selected status when modal opens
  useEffect(() => {
    if (isOpen && cvs.length > 0) {
      const current = (cvs[0].status as CvStatus) || 'active'
      setSelectedStatus(current)
    }
  }, [isOpen, cvs])

  if (!isOpen || cvs.length === 0) return null

  const isMultiple = cvs.length > 1
  const firstCv = cvs[0]
  const candidateName =
    firstCv.candidate?.full_name || firstCv.title || 'Ứng viên'

  const handleSubmit = async () => {
    // Gmail-imported applications need a screening decision and an email preview,
    // not only a CV status update. Hand single-candidate pass actions to that flow.
    if (selectedStatus === 'cv_passed' && cvs.length === 1 && onPassCv) {
      setIsSubmitting(true)
      try {
        const opened = await onPassCv(cvs[0])
        if (opened !== false) onClose()
      } catch (err: any) {
        toast.error(err?.message || 'Không thể mở luồng gửi thư pass CV.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    setIsSubmitting(true)
    try {
      if (onCustomUpdate) {
        for (const c of cvs) {
          await onCustomUpdate(c.id, selectedStatus)
        }
      } else {
        for (const c of cvs) {
          await cvRepository.updateCvStatus(c.id, selectedStatus)
        }
      }

      const statusObj = CV_STATUS_OPTIONS.find(
        (o) => o.value === selectedStatus,
      )
      const statusLabel = statusObj?.label || selectedStatus

      if (isMultiple) {
        toast.success(
          `Đã chuyển trạng thái cho ${cvs.length} hồ sơ thành "${statusLabel}".`,
        )
      } else {
        toast.success(
          `Đã chuyển trạng thái hồ sơ của "${candidateName}" thành "${statusLabel}".`,
        )
      }

      onSuccess?.()
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể cập nhật trạng thái hồ sơ.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all flex flex-col animate-zoomIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5"
                />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
              Chuyển trạng thái
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <svg
              className="w-5 h-5"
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

        {/* Body */}
        <div className="space-y-4 py-1">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
            {isMultiple
              ? `Bạn có chắc chắn muốn chuyển trạng thái cho ${cvs.length} hồ sơ đã chọn không?`
              : `Bạn có chắc chắn muốn chuyển trạng thái cho ứng viên `}
            {!isMultiple && (
              <span className="font-bold text-slate-900 dark:text-white">
                {candidateName}
              </span>
            )}
            {!isMultiple && ' không?'}
          </p>

          <div>
            <label
              htmlFor="cv-status-select"
              className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Trạng thái mới <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                id="cv-status-select"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as CvStatus)}
                disabled={isSubmitting}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] py-2.5 pl-3 pr-10 text-sm font-semibold text-slate-900 dark:text-slate-100 shadow-xs transition hover:border-slate-400 focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 cursor-pointer disabled:opacity-50"
              >
                {CV_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            {selectedStatus === 'cv_passed' && cvs.length === 1 && onPassCv && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Tiếp tục để xác nhận kết quả và soạn thư thông báo cho ứng viên.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 pt-5 mt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white px-5 py-2 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting && (
              <svg
                className="w-3.5 h-3.5 animate-spin text-white"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            )}
            {selectedStatus === 'cv_passed' && cvs.length === 1 && onPassCv
              ? 'Tiếp tục soạn thư'
              : 'Đồng ý'}
          </button>
        </div>
      </div>
    </div>
  )
}
