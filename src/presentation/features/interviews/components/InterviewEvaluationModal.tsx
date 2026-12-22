// Modal nhập nhận xét và đánh giá kết quả phỏng vấn ứng viên.
import { useEffect, useState, type FC } from 'react'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import { toast } from 'sonner'

export interface InterviewEvaluationModalProps {
  isOpen: boolean
  cv: CVDetail | null
  onClose: () => void
  onSaved: (cvId: string, evaluation: string | null) => void
}

function formatScheduleLabel(isoDate?: string | null): string | null {
  if (!isoDate) return null
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

export const InterviewEvaluationModal: FC<InterviewEvaluationModalProps> = ({
  isOpen,
  cv,
  onClose,
  onSaved,
}) => {
  const { cvRepository } = useRepository()
  const [evaluationText, setEvaluationText] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen && cv) {
      setEvaluationText(cv.note || '')
    }
  }, [isOpen, cv])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSaving, onClose])

  if (!isOpen || !cv) return null

  const candidateName = cv.candidate?.full_name || cv.title || 'Ứng viên'
  const scheduleLabel = formatScheduleLabel(cv.interview_schedule)
  const isScheduled = Boolean(cv.interview_schedule)
  const hasExistingEvaluation = Boolean(cv.note?.trim())

  const handleSave = async () => {
    if (!isScheduled) {
      toast.error('Chỉ được đánh giá ứng viên đã được đặt lịch phỏng vấn.')
      return
    }
    const clean = evaluationText.trim()
    if (!clean) {
      toast.error('Vui lòng nhập nội dung đánh giá phỏng vấn.')
      return
    }
    setIsSaving(true)
    try {
      const res = await cvRepository.updateCvNote(cv.id, clean)
      toast.success('Đã lưu đánh giá phỏng vấn!')
      onSaved(cv.id, res.note ?? clean)
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.error?.message ||
          'Không thể lưu đánh giá phỏng vấn.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleClear = async () => {
    if (!isScheduled) {
      toast.error('Chỉ được đánh giá ứng viên đã được đặt lịch phỏng vấn.')
      return
    }
    setIsSaving(true)
    try {
      const res = await cvRepository.updateCvNote(cv.id, null)
      toast.success('Đã xóa đánh giá phỏng vấn.')
      onSaved(cv.id, res.note ?? null)
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.error?.message ||
          'Không thể xóa đánh giá phỏng vấn.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="interview-evaluation-modal-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isSaving) onClose()
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3
              id="interview-evaluation-modal-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Đánh giá phỏng vấn
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Ứng viên:{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {candidateName}
              </span>
              {scheduleLabel ? ` · Lịch PV: ${scheduleLabel}` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition cursor-pointer disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {!isScheduled && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
            Chỉ được đánh giá khi ứng viên đã được đặt lịch phỏng vấn.
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="interview-evaluation-textarea"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Nội dung đánh giá <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="interview-evaluation-textarea"
            rows={5}
            value={evaluationText}
            onChange={(e) => setEvaluationText(e.target.value)}
            disabled={isSaving || !isScheduled}
            placeholder="Nhập nhận xét chuyên môn, kỹ năng, điểm mạnh/điểm cần lưu ý sau buổi phỏng vấn..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-[#0E1522] dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          {hasExistingEvaluation ? (
            <button
              type="button"
              disabled={isSaving || !isScheduled}
              onClick={handleClear}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Xóa đánh giá
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={isSaving || !isScheduled || !evaluationText.trim()}
              onClick={handleSave}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? 'Đang lưu...' : 'Lưu đánh giá'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
