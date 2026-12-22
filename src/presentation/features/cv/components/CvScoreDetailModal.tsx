// Modal xem chi tiết điểm chấm AI của một CV.
import { useEffect, useState, type FC } from 'react'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import { getDisplayCvScore } from '../cvHelpers'
import { CvScoringPanel } from './detail/CvScoringPanel'

export interface CvScoreDetailModalProps {
  cv: CVDetail | null
  isOpen: boolean
  onClose: () => void
  sessionTitle?: string | null
  onOpenCvDetail?: (cv: CVDetail) => void
}

export const CvScoreDetailModal: FC<CvScoreDetailModalProps> = ({
  cv,
  isOpen,
  onClose,
  sessionTitle,
  onOpenCvDetail,
}) => {
  const { cvRepository } = useRepository()
  const [detailedCv, setDetailedCv] = useState<CVDetail | null>(cv)
  const [isLoadingScore, setIsLoadingScore] = useState(false)

  useEffect(() => {
    setDetailedCv(cv)
  }, [cv])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen || !cv?.id) return
    if (cv._hydratedFull) return
    if (cv.score?.component_scores && cv.score?.weights_used) return

    let active = true
    setIsLoadingScore(true)
    cvRepository
      .getCvDetail(cv.id)
      .then((fresh) => {
        if (active && fresh) {
          setDetailedCv(fresh)
        }
      })
      .catch(() => {
        // Keep summary cv data as fallback
      })
      .finally(() => {
        if (active) setIsLoadingScore(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, cv?.id, cv?.score, cvRepository])

  if (!isOpen || !cv) return null

  const activeCv = detailedCv || cv
  const fallbackScore = getDisplayCvScore(activeCv)
  const displayScore =
    activeCv.score?.final_score != null
      ? Number(activeCv.score.final_score)
      : fallbackScore
  const isDisqualified = Boolean(activeCv.score?.disqualified)

  const scoreBadgeClass =
    displayScore === null
      ? 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
      : isDisqualified
        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
        : displayScore >= 80
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
          : displayScore >= 60
            ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
            : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'

  const candidateName =
    activeCv.candidate?.full_name?.trim() || activeCv.title || 'Ứng viên'
  const candidateEmail = activeCv.candidate?.email?.trim()

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-score-detail-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl dark:border-[#222E42] dark:bg-[#0B0F17]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-6 py-4 dark:border-[#1E2638] dark:bg-[#131926]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="cv-score-detail-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Chi tiết điểm chấm CV
              </h2>
              {displayScore !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${scoreBadgeClass}`}
                >
                  {displayScore.toFixed(1)} / 100
                  {isDisqualified && ' · Loại'}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {candidateName}
              </span>
              {candidateEmail && ` · ${candidateEmail}`}
              {(sessionTitle || activeCv.title) &&
                ` · ${sessionTitle || activeCv.title}`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1E2638] dark:hover:text-slate-200 transition cursor-pointer"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <CvScoringPanel cv={activeCv} isLoadingScore={isLoadingScore} />
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-white px-6 py-3.5 dark:border-[#1E2638] dark:bg-[#131926]">
          {onOpenCvDetail && (
            <button
              type="button"
              onClick={() => onOpenCvDetail(activeCv)}
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer"
            >
              Xem hồ sơ đầy đủ
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-200 dark:hover:bg-[#1C2538] transition cursor-pointer"
          >
            Đóng
          </button>
        </footer>
      </div>
    </div>
  )
}