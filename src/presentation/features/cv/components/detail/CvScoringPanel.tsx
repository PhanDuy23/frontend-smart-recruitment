// Panel hiển thị điểm tổng, điểm thành phần và phân tích khớp JD–CV.
import {
  type CVDetail,
  type ComponentScores,
  type ScoreBreakdown,
  type ScoringReasons,
} from '@/domain/models/CV'
import {
  formatScoringSkillRefList,
  splitScoringReasonSentences,
  getDisplayCvScore,
  getScorePenaltyTotal,
  hasScorePenaltyDetail,
} from '../../cvHelpers'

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

export interface CvScoringPanelProps {
  cv: CVDetail
  isLoadingScore?: boolean
  className?: string
}

export function CvScoringPanel({
  cv,
  isLoadingScore = false,
  className = '',
}: CvScoringPanelProps) {
  const score: ScoreBreakdown | null = cv.score ?? null
  const fallbackScore = getDisplayCvScore(cv)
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

  const barTone = (v: number) =>
    v >= 80 ? 'bg-emerald-500' : v >= 60 ? 'bg-amber-500' : 'bg-rose-500'

  return (
    <div className={`max-w-3xl space-y-4 ${className}`}>
      {isLoadingScore && !score?.component_scores ? (
        <div className="rs-cv-scoring-panel rounded-xl border border-slate-200/80 bg-slate-50/70 p-6 text-center text-xs font-medium text-slate-500 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400">
          Đang tải chi tiết điểm chấm...
        </div>
      ) : score ? (
        <div className="rs-cv-scoring-panel space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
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
                  {displayScore !== null ? displayScore.toFixed(1) : '—'}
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
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
              <strong>Không đạt điều kiện bắt buộc:</strong>{' '}
              {(score.disqualification_reasons || []).join(', ') ||
                'Không đáp ứng tiêu chí cứng của JD.'}
            </div>
          )}

          {score.has_unevaluated_items && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
              <strong>Lưu ý:</strong> Điểm kinh nghiệm dùng mức mặc định do một
              số mục chưa được đánh giá chiều sâu
              {score.unevaluated_item_titles?.length
                ? ` (${score.unevaluated_item_titles.join(', ')})`
                : ''}
              .
            </div>
          )}

          {score.penalty && hasScorePenaltyDetail(score.penalty) ? (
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
                      −{score.penalty.missing_must_have_penalty.toFixed(1)}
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
                        ({score.penalty.hard_constraint_violations.join(', ')})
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
                <div className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-rose-800/90 dark:text-rose-200/90">
                  {splitScoringReasonSentences(score.reasons.penalty).map(
                    (sentence) => (
                      <p key={sentence}>{sentence}</p>
                    ),
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {score.component_scores && score.weights_used ? (
            <div className="space-y-3.5">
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
                    {reason ? (
                      <div className="space-y-1.5">
                        {splitScoringReasonSentences(reason).map((sentence) => (
                          <p
                            key={sentence}
                            className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400"
                          >
                            {sentence}
                          </p>
                        ))}
                      </div>
                    ) : null}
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
        <div className="rs-cv-scoring-panel rounded-xl border border-slate-200/80 bg-white p-5 text-center dark:border-[#222E42] dark:bg-[#131926]">
          <p className={`text-2xl font-extrabold tabular-nums ${scoreTone}`}>
            {fallbackScore.toFixed(1)} / 100
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hồ sơ chưa có chi tiết điểm theo từng tiêu chí.
          </p>
        </div>
      ) : (
        <div className="rs-cv-scoring-panel rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-[#222E42] dark:text-slate-400">
          Hồ sơ này chưa có dữ liệu điểm chấm.
        </div>
      )}
    </div>
  )
}