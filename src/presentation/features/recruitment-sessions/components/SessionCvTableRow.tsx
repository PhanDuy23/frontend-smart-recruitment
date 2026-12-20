import { memo, useCallback, type FC } from 'react'
import {
  type CVDetail,
  type CvSortField,
  type CvStatus,
} from '@/domain/models/CV'
import { MenuSelect } from '@/presentation/features/cv/components/filter/CvFilterPrimitives'
import {
  CV_STATUS_OPTIONS,
  getAvailableStatusOptions,
  type CvStatusStage,
} from '@/presentation/components/modal/ChangeCvStatusModal'
import {
  formatDateTime,
  formatCvTotalExperienceCompact,
  formatMonthsDuration,
  getCvProcessingErrorReason,
  getDisplayCvScore,
  getScorePenaltyTotal,
  isCvProcessingFailed,
} from '@/presentation/features/cv/cvHelpers'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import {
  getPipelineToneClass,
  renderCvPipelineStatusBadge,
  renderCvProcessingStatusBadge,
} from './sessionCvBadges'

export interface SessionCvTableRowProps {
  cv: CVDetail
  sortField: CvSortField
  readOnly: boolean
  statusStage: CvStatusStage
  isSelected: boolean
  isStatusUpdating: boolean
  onToggleSelect: (id: string) => void
  onOpenCv: (cv: CVDetail) => void
  onOpenScore?: (cv: CVDetail) => void
  onOpenJdMatch?: (cv: CVDetail) => void
  onOpenOcrReview?: (cv: CVDetail) => void
  onOpenStatusModal: (cvs: CVDetail[]) => void
  onCvStatusChange?: (cv: CVDetail, status: CvStatus) => Promise<void>
  onStatusUpdateStart: (id: string) => void
  onStatusUpdateEnd: (id: string) => void
}

function scoreBadgeClass(
  finalScore: number | null,
  isDisqualified: boolean,
): string {
  if (finalScore === null) return ''
  if (isDisqualified) {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
  }
  if (finalScore >= 80) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
  }
  if (finalScore >= 60) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
  }
  return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
}

function matchBadgeClass(normalizedMatchRatio: number | null): string {
  if (normalizedMatchRatio === null) return ''
  if (normalizedMatchRatio >= 0.7) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
  }
  if (normalizedMatchRatio >= 0.5) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
  }
  return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
}

const SessionCvTableRowInner: FC<SessionCvTableRowProps> = ({
  cv,
  sortField,
  readOnly,
  statusStage,
  isSelected,
  isStatusUpdating,
  onToggleSelect,
  onOpenCv,
  onOpenScore,
  onOpenJdMatch,
  onOpenOcrReview,
  onOpenStatusModal,
  onCvStatusChange,
  onStatusUpdateStart,
  onStatusUpdateEnd,
}) => {
  const fullName =
    cv.candidate?.full_name?.trim() || cv.title || 'Chưa cập nhật tên'
  const candidateEmail = cv.candidate?.email?.trim() || ''
  const candidatePhone = cv.candidate?.phone_number?.trim() || ''
  const summaryText = cv.summary?.trim() || ''
  const experienceLabel = formatCvTotalExperienceCompact(cv)
  const experienceTitle =
    cv.total_months_of_experience != null
      ? formatMonthsDuration(cv.total_months_of_experience) ?? experienceLabel
      : experienceLabel
  const processingFailed = isCvProcessingFailed(cv)
  const processingErrorReason = getCvProcessingErrorReason(cv)
  const showProcessingErrorInSummary =
    !summaryText && processingFailed && processingErrorReason

  const finalScore = getDisplayCvScore(cv)
  const scorePenaltyTotal = getScorePenaltyTotal(cv.score?.penalty)
  const weightedBeforePenalty = cv.score?.weighted_sum
  const isDisqualified = Boolean(cv.score?.disqualified)
  const matchScore =
    cv.jd_match?.score !== null && cv.jd_match?.score !== undefined
      ? Number(cv.jd_match.score)
      : null
  const matchAggregate = cv.jd_match?.aggregate ?? 'mean'
  const matchPairCount = cv.jd_match?.pair_count ?? 0
  const normalizedMatchRatio =
    matchScore !== null
      ? matchAggregate === 'sum' && matchPairCount > 0
        ? matchScore / matchPairCount
        : matchScore
      : null

  const isAiMatchSort = sortField === 'jd_cv_similarity'

  const procStatus = cv.processing_status || 'pending'
  const procStatusNorm = procStatus.toLowerCase()
  const showProcessingColumnBadge = procStatusNorm !== 'completed'
  const isReviewRequired =
    procStatus?.toLowerCase() === 'review_required' ||
    cv.primary_file?.processing_status?.toLowerCase() === 'review_required' ||
    cv.files?.some(
      (f) => f.processing_status?.toLowerCase() === 'review_required',
    )

  const currentPipelineStatus = (cv.status || 'ACTIVE').toUpperCase() as CvStatus
  const transitionOptions = getAvailableStatusOptions(cv, statusStage)
  const statusSelectOptions = transitionOptions.some(
    (opt) => opt.value === currentPipelineStatus,
  )
    ? transitionOptions
    : [
        CV_STATUS_OPTIONS.find((opt) => opt.value === currentPipelineStatus) ?? {
          value: currentPipelineStatus,
          label: currentPipelineStatus,
        },
        ...transitionOptions,
      ]
  const pipelineStatusOptions = statusSelectOptions.map((opt) => opt.value)
  const pipelineStatusLabels = Object.fromEntries(
    statusSelectOptions.map((opt) => [opt.value, opt.label]),
  ) as Record<CvStatus, string>

  const handleRowClick = useCallback(() => {
    if (!readOnly && isReviewRequired && onOpenOcrReview) {
      onOpenOcrReview(cv)
    } else {
      onOpenCv(cv)
    }
  }, [cv, isReviewRequired, onOpenCv, onOpenOcrReview, readOnly])

  return (
    <tr
      onClick={handleRowClick}
      title={
        !readOnly && isReviewRequired ? 'Cần duyệt văn bản OCR' : undefined
      }
      className={`rs-session-cv-row group cursor-pointer transition ${
        isSelected
          ? 'rs-session-cv-row--selected bg-emerald-50/40 dark:bg-emerald-950/20'
          : isReviewRequired
            ? 'rs-session-cv-row--review bg-amber-50/30 dark:bg-amber-950/10'
            : processingFailed
              ? 'rs-session-cv-row--failed'
              : ''
      }`}
    >
      {!readOnly && (
        <td
          className="rs-session-cv-cell rs-session-cv-cell--select"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(cv.id)}
            aria-label={`Chọn hồ sơ ${fullName}`}
            className="rs-session-cv-checkbox"
          />
        </td>
      )}
      <td className="rs-session-cv-cell rs-session-cv-cell--candidate">
        <div className="rs-session-cv-candidate-name group-hover:underline">
          <span className="rs-session-cv-candidate-name-line">
            <span className="rs-session-cv-candidate-name-text" title={fullName}>
              {fullName}
            </span>
            <svg
              className="w-3 h-3 opacity-0 group-hover:opacity-100 text-emerald-600 dark:text-emerald-400 transition-opacity shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
              />
            </svg>
          </span>
        </div>
        {(candidateEmail || candidatePhone) && (
          <div className="rs-session-cv-candidate-meta">
            {candidateEmail ? (
              <span className="truncate" title={candidateEmail}>
                {candidateEmail}
              </span>
            ) : null}
            {candidateEmail && candidatePhone ? (
              <span className="rs-session-cv-meta-sep" aria-hidden>
                ·
              </span>
            ) : null}
            {candidatePhone ? (
              <span className="shrink-0">{candidatePhone}</span>
            ) : null}
          </div>
        )}
        {cv.interview_schedule && (
          <div className="mt-1.5">
            <span className="rs-session-cv-interview-chip">
              <svg
                className="rs-session-cv-interview-icon"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.75 3v2.25M17.25 3v2.25M4.5 8.25h15M4.5 19.5h15a1.5 1.5 0 001.5-1.5V6.75a1.5 1.5 0 00-1.5-1.5h-15a1.5 1.5 0 00-1.5 1.5v11.25a1.5 1.5 0 001.5 1.5z"
                />
              </svg>
              {formatDateTime(cv.interview_schedule)}
            </span>
          </div>
        )}
      </td>
      <td className="rs-session-cv-cell rs-session-cv-cell--experience">
        {experienceLabel ? (
          <span
            className="rs-session-cv-experience-value tabular-nums"
            title={experienceTitle ?? undefined}
          >
            {experienceLabel}
          </span>
        ) : (
          <span className="rs-session-cv-experience-empty">—</span>
        )}
      </td>
      <td className="rs-session-cv-cell rs-session-cv-cell--summary">
        {summaryText ? (
          <p className="rs-session-cv-summary" title={summaryText}>
            {summaryText}
          </p>
        ) : showProcessingErrorInSummary ? (
          <div className="rs-session-cv-error" title={processingErrorReason}>
            <span className="rs-session-cv-error-label">Lỗi xử lý</span>
            <p className="rs-session-cv-error-text">{processingErrorReason}</p>
          </div>
        ) : (
          <span className="rs-session-cv-summary-empty">Chưa có tóm tắt</span>
        )}
      </td>
      <td className="rs-session-cv-cell rs-session-cv-cell--metric">
        {isAiMatchSort ? (
          matchScore !== null ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onOpenJdMatch?.(cv)
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer hover:brightness-95 transition ${matchBadgeClass(normalizedMatchRatio)}`}
              title={`Xem chi tiết so sánh JD–CV (${matchAggregate === 'sum' ? 'Tổng' : 'Trung bình'} trên ${matchPairCount}/4 cặp vector)${finalScore !== null ? ` · Điểm chấm: ${finalScore.toFixed(1)}/100` : ''}`}
            >
              {matchAggregate === 'sum'
                ? `${matchScore.toFixed(2)}`
                : `${(matchScore * 100).toFixed(1)}%`}
              <span className="opacity-70 font-normal">({matchPairCount}/4)</span>
            </button>
          ) : (
            <span className="text-xs text-slate-400 italic">Chưa có vector</span>
          )
        ) : finalScore !== null ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenScore?.(cv)
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer hover:brightness-95 transition ${scoreBadgeClass(finalScore, isDisqualified)}`}
            title={
              isDisqualified
                ? `Xem chi tiết điểm · Không đạt điều kiện bắt buộc: ${(cv.score?.disqualification_reasons || []).join(', ')}`
                : [
                    `Điểm sau penalty: ${finalScore.toFixed(1)}`,
                    scorePenaltyTotal > 0
                      ? `Khấu trừ penalty: −${scorePenaltyTotal.toFixed(1)}${
                          weightedBeforePenalty != null
                            ? ` (thành phần ${Number(weightedBeforePenalty).toFixed(1)})`
                            : ''
                        }`
                      : null,
                    'Nhấn để xem chi tiết',
                  ]
                    .filter(Boolean)
                    .join(' · ')
            }
          >
            <span className="tabular-nums">{finalScore.toFixed(1)}</span>
            {scorePenaltyTotal > 0 ? (
              <span className="opacity-80 font-normal text-[10px]">
                −{scorePenaltyTotal.toFixed(0)}P
              </span>
            ) : null}
            {isDisqualified && ' · Loại'}
          </button>
        ) : (
          <span className="text-xs text-slate-400 italic">Chưa chấm</span>
        )}
      </td>
      <td className="rs-session-cv-cell rs-session-cv-cell--processing">
        {showProcessingColumnBadge ? (
          <span onClick={(e) => e.stopPropagation()}>
            {renderCvProcessingStatusBadge(procStatus, {
              title: processingErrorReason,
            })}
          </span>
        ) : (
          <span className="rs-session-cv-processing-done" aria-hidden>
            —
          </span>
        )}
      </td>
      <td
        className="rs-session-cv-cell rs-session-cv-cell--pipeline"
        onClick={(e) => e.stopPropagation()}
      >
        {readOnly ? (
          renderCvPipelineStatusBadge(cv.status)
        ) : onCvStatusChange ? (
            <MenuSelect
              id={`session-cv-status-${cv.id}`}
              value={currentPipelineStatus}
              options={pipelineStatusOptions}
              labels={pipelineStatusLabels}
              disabled={isStatusUpdating}
              usePortal
              ariaLabel={`Chuyển trạng thái hồ sơ ${fullName}`}
              className="rs-session-cv-pipeline-select mx-auto w-full max-w-[184px]"
              triggerClassName={`rs-session-cv-pipeline ${getPipelineToneClass(currentPipelineStatus)} rs-session-cv-pipeline-menu-trigger`}
              menuClassName="rs-session-cv-pipeline-menu"
              onChange={(nextStatus) => {
                if (nextStatus === currentPipelineStatus || isStatusUpdating) {
                  return
                }
                onStatusUpdateStart(cv.id)
                void (async () => {
                  try {
                    await onCvStatusChange(cv, nextStatus)
                    const statusLabel =
                      CV_STATUS_OPTIONS.find((o) => o.value === nextStatus)
                        ?.label || nextStatus
                    toast.success(
                      `Đã chuyển trạng thái "${fullName}" thành "${statusLabel}".`,
                    )
                  } catch (err: unknown) {
                    toast.error(
                      extractApiErrorMessage(
                        err,
                        'Không thể cập nhật trạng thái hồ sơ.',
                      ),
                    )
                  } finally {
                    onStatusUpdateEnd(cv.id)
                  }
                })()
              }}
            />
        ) : (
          <button
            type="button"
            onClick={() => onOpenStatusModal([cv])}
            className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
            title="Chuyển vòng tuyển dụng"
          >
            <svg
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5"
              />
            </svg>
          </button>
        )}
      </td>
    </tr>
  )
}

export const SessionCvTableRow = memo(SessionCvTableRowInner)