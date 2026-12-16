import { useEffect, useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import {
  type CVDetail,
  type ComponentScores,
  type ScoreBreakdown,
  type ScoringReasons,
} from '@/domain/models/CV'
import {
  formatScoringReasonText,
  formatScoringSkillRefList,
  getDisplayCvScore,
  getScorePenaltyTotal,
  hasScorePenaltyDetail,
} from '../cvHelpers'

const SCORE_CRITERIA: ReadonlyArray<{
  key: keyof ComponentScores
  reasonKey: keyof ScoringReasons
  label: string
}> = [
  { key: 'tech_skills', reasonKey: 'tech', label: 'Kỹ năng kỹ thuật' },
  { key: 'experience_depth', reasonKey: 'exp', label: 'Chiều sâu kinh nghiệm' },
  { key: 'domain_semantic', reasonKey: 'domain', label: 'Phù hợp lĩnh vực' },
  { key: 'education', reasonKey: 'edu', label: 'Học vấn' },
  { key: 'language_cert', reasonKey: 'lang_cert', label: 'Ngoại ngữ & Chứng chỉ' },
]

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
  const score: ScoreBreakdown | null = activeCv.score ?? null
  const fallbackScore = getDisplayCvScore(activeCv)
  const weightedSum = score ? Number(score.weighted_sum ?? 0) : null
  const penaltyTotal = score ? getScorePenaltyTotal(score.penalty) : 0
  const displayScore = score
    ? Number(score.final_score ?? fallbackScore ?? 0)
    : fallbackScore

  const isDisqualified = Boolean(score?.disqualified)
  const scoreTone =
    displayScore === null
      ? 'text-slate-500 dark:text-slate-400'
      : isDisqualified
        ? 'text-rose-600 dark:text-rose-400'
        : displayScore >= 80
          ? 'text-emerald-600 dark:text-emerald-400'
          : displayScore >= 60
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-rose-600 dark:text-rose-400'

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

  const barTone = (v: number) =>
    v >= 80 ? 'bg-emerald-500' : v >= 60 ? 'bg-amber-500' : 'bg-rose-500'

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
        {/* Header */}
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {isLoadingScore && !score?.component_scores ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-6 text-center text-xs font-medium text-slate-500 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400">
              Đang tải chi tiết điểm chấm...
            </div>
          ) : score ? (
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-[#1E2638]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                    Đánh giá độ phù hợp JD
                  </h3>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={`text-xl font-extrabold tabular-nums ${scoreTone}`}
                    >
                      {displayScore !== null
                        ? displayScore.toFixed(1)
                        : '—'}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      / 100
                    </span>
                  </div>
                  {weightedSum !== null && hasScorePenaltyDetail(score.penalty) ? (
                    <span className="text-[10px] tabular-nums text-rose-600 dark:text-rose-400">
                      Thành phần {weightedSum.toFixed(1)} − penalty{' '}
                      {penaltyTotal.toFixed(1)}
                    </span>
                  ) : null}
                </div>
              </div>

              {score.disqualified && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  <strong>Không đạt điều kiện bắt buộc:</strong>{' '}
                  {(score.disqualification_reasons || []).join(', ') ||
                    'Không đáp ứng tiêu chí cứng của JD.'}
                </div>
              )}

              {score.has_unevaluated_items && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  <strong>Lưu ý:</strong> Điểm kinh nghiệm dùng mức mặc định do
                  một số mục chưa được đánh giá chiều sâu
                  {score.unevaluated_item_titles?.length
                    ? ` (${score.unevaluated_item_titles.join(', ')})`
                    : ''}
                  .
                </div>
              )}

              {score.penalty &&
              (hasScorePenaltyDetail(score.penalty) ||
                (score.reasons?.penalty || '').trim()) ? (
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 px-3 py-2.5 dark:border-rose-900/50 dark:bg-rose-950/25">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                    Khấu trừ penalty
                    {penaltyTotal > 0 && (
                      <span className="ml-1.5 tabular-nums">
                        (−{penaltyTotal.toFixed(1)})
                      </span>
                    )}
                  </h4>
                  <ul className="space-y-1.5 text-[11px] text-rose-900 dark:text-rose-100">
                    {Number(score.penalty.missing_must_have_penalty) > 0 && (
                      <li>
                        Thiếu kỹ năng bắt buộc / nhóm OR:{' '}
                        <strong className="tabular-nums">
                          −
                          {score.penalty.missing_must_have_penalty.toFixed(1)}
                        </strong>
                        {score.penalty.missing_must_have_skills?.length ? (
                          <span className="text-rose-700/90 dark:text-rose-200/90">
                            {' '}
                            (
                            {formatScoringSkillRefList(
                              score.penalty.missing_must_have_skills,
                            )}
                            )
                          </span>
                        ) : null}
                      </li>
                    )}
                    {Number(score.penalty.exp_range_penalty) > 0 && (
                      <li>
                        Kinh nghiệm dưới JD (
                        {score.penalty.exp_range_shortage_months} tháng):{' '}
                        <strong className="tabular-nums">
                          −{score.penalty.exp_range_penalty.toFixed(1)}
                        </strong>
                      </li>
                    )}
                    {Number(score.penalty.hard_constraint_penalty) > 0 && (
                      <li>
                        Vi phạm ràng buộc cứng:{' '}
                        <strong className="tabular-nums">
                          −{score.penalty.hard_constraint_penalty.toFixed(1)}
                        </strong>
                        {score.penalty.hard_constraint_violations?.length ? (
                          <span>
                            {' '}
                            (
                            {score.penalty.hard_constraint_violations.join(', ')}
                            )
                          </span>
                        ) : null}
                      </li>
                    )}
                    {Number(score.penalty.job_hopping_penalty) > 0 && (
                      <li>
                        Nhảy việc:{' '}
                        <strong className="tabular-nums">
                          −{score.penalty.job_hopping_penalty.toFixed(1)}
                        </strong>
                      </li>
                    )}
                    {Number(score.penalty.employment_gap_penalty) > 0 && (
                      <li>
                        Khoảng trống việc làm:{' '}
                        <strong className="tabular-nums">
                          −{score.penalty.employment_gap_penalty.toFixed(1)}
                        </strong>
                      </li>
                    )}
                    {Number(score.penalty.keyword_stuffing_penalty) > 0 && (
                      <li>
                        Kỹ năng thiếu bằng chứng:{' '}
                        <strong className="tabular-nums">
                          −{score.penalty.keyword_stuffing_penalty.toFixed(1)}
                        </strong>
                      </li>
                    )}
                  </ul>
                  {score.reasons?.penalty?.trim() ? (
                    <p className="mt-2 text-[11px] leading-relaxed text-rose-800/90 dark:text-rose-200/90">
                      {formatScoringReasonText(score.reasons.penalty)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {score.component_scores && score.weights_used ? (
                <div className="space-y-3.5">
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Tỷ lệ % là{' '}
                    <strong className="font-semibold text-slate-700 dark:text-slate-200">
                      trọng số thực tế khi chấm
                    </strong>{' '}
                    (có thể khác preset JD khi JD không yêu cầu học vấn hoặc
                    ngoại ngữ/chứng chỉ). Thang điểm 0–100; điểm có thể cao và
                    phân tán hơn sau khi cập nhật quy tắc chấm.
                  </p>
                  {SCORE_CRITERIA.map(({ key, reasonKey, label }) => {
                    const raw = Number(score.component_scores[key] ?? 0)
                    const weight = Number(score.weights_used[key] ?? 0)
                    const weighted = raw * weight
                    const reason = score.reasons?.[reasonKey]
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {label}
                          </span>
                          <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                            <strong className="text-slate-800 dark:text-slate-100">
                              {raw.toFixed(1)}
                            </strong>{' '}
                            × {(weight * 100).toFixed(0)}% ={' '}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {weighted.toFixed(1)}
                            </strong>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1C2638]">
                          <div
                            className={`h-full rounded-full transition-all ${barTone(raw)}`}
                            style={{
                              width: `${Math.max(0, Math.min(100, raw))}%`,
                            }}
                          />
                        </div>
                        {reason && (
                          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                            {formatScoringReasonText(reason)}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chưa có phân tích điểm thành phần cho hồ sơ này.
                </p>
              )}
            </div>
          ) : fallbackScore !== null ? (
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 text-center dark:border-[#222E42] dark:bg-[#131926]">
              <p className={`text-2xl font-extrabold tabular-nums ${scoreTone}`}>
                {fallbackScore.toFixed(1)} / 100
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Hồ sơ chưa có chi tiết điểm theo từng tiêu chí.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-[#222E42] dark:text-slate-400">
              Hồ sơ này chưa có dữ liệu điểm chấm.
            </div>
          )}
        </div>

        {/* Footer */}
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
