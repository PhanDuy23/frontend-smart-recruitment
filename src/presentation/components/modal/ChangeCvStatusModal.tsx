// Modal chuyển trạng thái vòng tuyển dụng cho một hoặc nhiều CV cùng lúc.
import { useState, useEffect, type FC } from 'react'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'

export type CvStatusStage = 'screening' | 'interview' | 'offer' | 'archive'

export interface ChangeCvStatusModalProps {
  isOpen: boolean
  onClose: () => void
  cvs: CVDetail[]
  stage?: CvStatusStage
  onSuccess?: (result?: { cvIds: string[]; status: CvStatus }) => void
  onCustomUpdate?: (cvId: string, status: CvStatus) => Promise<void>
}

export const CV_STATUS_OPTIONS: {
  value: CvStatus
  label: string
  description?: string
}[] = [
  { value: 'ACTIVE', label: 'Đang xử lý' },
  { value: 'CV_PASSED', label: 'Đạt vòng CV' },
  { value: 'CV_FAILED', label: 'Không đạt vòng CV' },
  { value: 'INTERVIEW_PASSED', label: 'Đạt phỏng vấn' },
  { value: 'INTERVIEW_FAILED', label: 'Không đạt phỏng vấn' },
  { value: 'HIRED', label: 'Đã tuyển' },
  { value: 'ARCHIVED', label: 'Lưu trữ' },
  { value: 'DRAFT', label: 'Đang xử lý' },
]

const STAGE_STATUS_MAP: Record<CvStatusStage, CvStatus[]> = {
  screening: ['CV_PASSED', 'CV_FAILED'],
  interview: ['INTERVIEW_PASSED', 'INTERVIEW_FAILED'],
  offer: ['HIRED'],
  archive: ['ACTIVE'],
}

/** Resolve valid target statuses for a recruitment stage or infer from CV status. */
export function getAvailableCvStatuses(
  cvsOrStatus?: CVDetail[] | CVDetail | CvStatus | null,
  stage?: CvStatusStage,
): CvStatus[] {
  if (stage) {
    return STAGE_STATUS_MAP[stage]
  }

  let rawStatus: string | undefined
  if (typeof cvsOrStatus === 'string') {
    rawStatus = cvsOrStatus
  } else if (Array.isArray(cvsOrStatus)) {
    rawStatus = cvsOrStatus[0]?.status
  } else if (cvsOrStatus) {
    rawStatus = cvsOrStatus.status
  }

  const current = (rawStatus || 'ACTIVE').toUpperCase() as CvStatus
  switch (current) {
    case 'ACTIVE':
    case 'DRAFT':
    case 'CV_FAILED':
      return STAGE_STATUS_MAP.screening
    case 'CV_PASSED':
    case 'INTERVIEW_FAILED':
      return STAGE_STATUS_MAP.interview
    case 'INTERVIEW_PASSED':
    case 'HIRED':
      return STAGE_STATUS_MAP.offer
    case 'ARCHIVED':
      return STAGE_STATUS_MAP.archive
    default:
      return STAGE_STATUS_MAP.screening
  }
}

export function getAvailableStatusOptions(
  cvsOrStatus?: CVDetail[] | CVDetail | CvStatus | null,
  stage?: CvStatusStage,
) {
  const allowed = getAvailableCvStatuses(cvsOrStatus, stage)
  return CV_STATUS_OPTIONS.filter((opt) => allowed.includes(opt.value))
}

export const ChangeCvStatusModal: FC<ChangeCvStatusModalProps> = ({
  isOpen,
  onClose,
  cvs,
  stage,
  onSuccess,
  onCustomUpdate,
}) => {
  const { cvRepository } = useRepository()
  const availableOptions = getAvailableStatusOptions(cvs, stage)
  const [selectedStatus, setSelectedStatus] = useState<CvStatus>(
    availableOptions[0]?.value || 'CV_PASSED',
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync selected status when modal opens
  useEffect(() => {
    if (isOpen && cvs.length > 0) {
      const current = (cvs[0].status || 'ACTIVE').toUpperCase() as CvStatus
      const options = getAvailableStatusOptions(cvs, stage)
      const nextStatus = options.some((opt) => opt.value === current)
        ? current
        : options[0]?.value || 'CV_PASSED'
      setSelectedStatus(nextStatus)
    }
  }, [isOpen, cvs, stage])

  if (!isOpen || cvs.length === 0) return null

  const isMultiple = cvs.length > 1
  const firstCv = cvs[0]
  const candidateName = firstCv.candidate?.full_name || firstCv.title || 'Ứng viên'

  const handleSubmit = async () => {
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

      const statusObj = CV_STATUS_OPTIONS.find((o) => o.value === selectedStatus)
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

      onSuccess?.({ cvIds: cvs.map((c) => c.id), status: selectedStatus })
      onClose()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể cập nhật trạng thái hồ sơ.'),
      )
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
            {isMultiple ? (
              `${cvs.length} hồ sơ đã chọn`
            ) : (
              <>
                Ứng viên:{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {candidateName}
                </span>
              </>
            )}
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
                {availableOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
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
            Đồng ý
          </button>
        </div>
      </div>
    </div>
  )
}
