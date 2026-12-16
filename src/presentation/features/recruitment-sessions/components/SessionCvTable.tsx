import { useState, type FC } from 'react'
import {
  type CVDetail,
  type CvProcessingStatus,
  type CvSortField,
  type CvStatus,
  type SortOrder,
} from '@/domain/models/CV'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { Select } from '@/presentation/features/cv/components/filter/CvFilterPrimitives'
import {
  CV_STATUS_OPTIONS,
  getAvailableStatusOptions,
  type CvStatusStage,
} from '@/presentation/components/modal/ChangeCvStatusModal'
import {
  formatDateTime,
  getCvProcessingErrorReason,
  getDisplayCvScore,
  getScorePenaltyTotal,
  isCvProcessingFailed,
  labelOf,
  PROCESSING_STATUS_LABELS,
} from '@/presentation/features/cv/cvHelpers'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'

interface SessionCvTableProps {
  sessionLevel?: string | null
  cvs: CVDetail[]
  totalCvs: number
  loadingCvs: boolean
  page: number
  pageSize: number
  onPageChange: (val: number) => void
  onPageSizeChange: (val: number) => void
  sortField: CvSortField
  sortOrder: SortOrder
  onSort: (field: CvSortField) => void
  onOpenCvModal: (cv: CVDetail) => void
  onOpenScoreModal?: (cv: CVDetail) => void
  onOpenJdMatchModal?: (cv: CVDetail) => void
  onOpenOcrReview?: (cv: CVDetail) => void
  onOpenStatusModal: (cvs: CVDetail[]) => void
  onCvStatusChange?: (cv: CVDetail, status: CvStatus) => Promise<void>
  statusStage?: CvStatusStage
  onApproveCv?: (cv: CVDetail) => void
  onRejectCv?: (cv: CVDetail) => void
  onSendEmail?: (cv: CVDetail) => void
  onBatchApprove?: (cvs: CVDetail[]) => void
  onBatchReject?: (cvs: CVDetail[]) => void
  readOnly?: boolean
}

const SESSION_CV_PROC_CLASS: Record<string, string> = {
  pending: 'rs-session-cv-proc--pending',
  processing: 'rs-session-cv-proc--processing',
  completed: 'rs-session-cv-proc--completed',
  failed: 'rs-session-cv-proc--failed',
  review_required: 'rs-session-cv-proc--review',
}

export const renderCvProcessingStatusBadge = (
  processingStatus?: string | null,
) => {
  const normalized = (processingStatus || 'pending').toLowerCase()
  const label =
    labelOf(PROCESSING_STATUS_LABELS, normalized as CvProcessingStatus) ||
    processingStatus ||
    'Chờ xử lý'
  const tone =
    SESSION_CV_PROC_CLASS[normalized] ?? SESSION_CV_PROC_CLASS.pending
  return (
    <span className={`rs-session-cv-proc ${tone}`}>
      <span className="rs-session-cv-proc-dot" aria-hidden />
      {label}
    </span>
  )
}

export const SessionCvTable: FC<SessionCvTableProps> = ({
  cvs,
  totalCvs,
  loadingCvs,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortField,
  sortOrder,
  onSort,
  onOpenCvModal,
  onOpenScoreModal,
  onOpenJdMatchModal,
  onOpenOcrReview,
  onOpenStatusModal,
  onCvStatusChange,
  statusStage = 'screening',
  readOnly = false,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [statusUpdatingIds, setStatusUpdatingIds] = useState<Set<string>>(
    new Set(),
  )

  const isAllSelected =
    cvs.length > 0 && cvs.every((c) => selectedIds.has(c.id))
  const emptyColSpan = readOnly ? 4 : 6

  const selectedCvs = cvs.filter((c) => selectedIds.has(c.id))
  const visibleSelectedCount = selectedCvs.length

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(cvs.map((c) => c.id)))
    }
  }

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <div className="rs-panel rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
      {/* Batch Actions Bar (only when CVs are selected) */}
      {!readOnly && visibleSelectedCount > 0 && (
        <div className="rs-table-toolbar border-b border-slate-100 dark:border-[#222E42] bg-emerald-50/40 dark:bg-emerald-950/20 px-5 py-2.5 flex items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Đã chọn <strong className="text-emerald-600 dark:text-emerald-400">{visibleSelectedCount}</strong> hồ sơ:
            </span>
            <button
              type="button"
              onClick={() => {
                if (selectedCvs.length > 0) {
                  onOpenStatusModal(selectedCvs)
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs transition cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5" />
              </svg>
              Chuyển trạng thái ({visibleSelectedCount})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1 py-1 transition cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* CV Data Table */}
      <div className="rs-table-container overflow-x-auto">
        <table className="rs-data-table rs-session-cv-table w-full">
          <thead>
            <tr className="bg-slate-50/70 dark:bg-[#101725] border-b border-slate-200/80 dark:border-[#222E42]">
              {!readOnly && (
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    aria-label="Chọn tất cả hồ sơ"
                    className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </th>
              )}
              <SortableTh
                field="candidate_full_name"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
              >
                Họ và tên ứng viên
              </SortableTh>
              <SortableTh className="rs-session-cv-col-summary" style={{ minWidth: '220px' }}>
                Tóm tắt
              </SortableTh>
              <SortableTh
                field={
                  sortField === 'jd_cv_similarity'
                    ? 'jd_cv_similarity'
                    : 'final_score'
                }
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
                style={{ minWidth: '145px', whiteSpace: 'nowrap' }}
              >
                {sortField === 'jd_cv_similarity'
                  ? 'Độ khớp JD (AI)'
                  : 'Điểm chấm'}
              </SortableTh>
              <SortableTh style={{ minWidth: '155px', whiteSpace: 'nowrap' }}>
                Trạng thái hồ sơ
              </SortableTh>
              {!readOnly && (
                <SortableTh
                  align="center"
                  style={{ minWidth: '160px', textAlign: 'center', whiteSpace: 'nowrap' }}
                >
                  Chuyển trạng thái
                </SortableTh>
              )}
            </tr>
          </thead>
          <tbody>
            {loadingCvs ? (
              <tr>
                <td colSpan={emptyColSpan}>
                  <div className="rs-empty-state py-12 text-center">
                    <div className="rs-empty-state-icon text-3xl mb-2">⏳</div>
                    <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                      Đang tải...
                    </h3>
                  </div>
                </td>
              </tr>
            ) : cvs.length === 0 ? (
              <tr>
                <td colSpan={emptyColSpan}>
                  <div className="rs-empty-state py-12 text-center">
                    <div className="rs-empty-state-icon text-3xl mb-2">📄</div>
                    <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                      Không có hồ sơ phù hợp
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Thử đổi từ khóa hoặc bộ lọc.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              cvs.map((cv) => {
                const fullName =
                  cv.candidate?.full_name?.trim() ||
                  cv.title ||
                  'Chưa cập nhật tên'
                const candidateEmail = cv.candidate?.email?.trim() || ''
                const candidatePhone = cv.candidate?.phone_number?.trim() || ''
                const summaryText = cv.summary?.trim() || ''
                const processingFailed = isCvProcessingFailed(cv)
                const processingErrorReason = getCvProcessingErrorReason(cv)
                const showProcessingErrorInSummary =
                  !summaryText && processingFailed && processingErrorReason

                const isAiMatchSort = sortField === 'jd_cv_similarity'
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

                const matchBadgeCls =
                  normalizedMatchRatio !== null
                    ? normalizedMatchRatio >= 0.7
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : normalizedMatchRatio >= 0.5
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    : ''

                const scoreBadgeCls =
                  finalScore !== null
                    ? isDisqualified
                      ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                      : finalScore >= 80
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                        : finalScore >= 60
                          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                    : ''

                const procStatus = cv.processing_status || 'pending'

                const isSelected = selectedIds.has(cv.id)
                const isReviewRequired =
                  procStatus?.toLowerCase() === 'review_required' ||
                  cv.primary_file?.processing_status?.toLowerCase() ===
                    'review_required' ||
                  cv.files?.some(
                    (f) =>
                      f.processing_status?.toLowerCase() === 'review_required',
                  )

                const currentPipelineStatus = (
                  cv.status || 'ACTIVE'
                ).toUpperCase() as CvStatus
                const transitionOptions = getAvailableStatusOptions(
                  cv,
                  statusStage,
                )
                const statusSelectOptions = transitionOptions.some(
                  (opt) => opt.value === currentPipelineStatus,
                )
                  ? transitionOptions
                  : [
                      CV_STATUS_OPTIONS.find(
                        (opt) => opt.value === currentPipelineStatus,
                      ) ?? {
                        value: currentPipelineStatus,
                        label: currentPipelineStatus,
                      },
                      ...transitionOptions,
                    ]
                const isStatusUpdating = statusUpdatingIds.has(cv.id)
                const pipelineStatusOptions = statusSelectOptions.map(
                  (opt) => opt.value,
                )
                const pipelineStatusLabels = Object.fromEntries(
                  statusSelectOptions.map((opt) => [opt.value, opt.label]),
                ) as Record<CvStatus, string>

                return (
                  <tr
                    key={cv.id}
                    onClick={() => {
                      if (!readOnly && isReviewRequired && onOpenOcrReview) {
                        onOpenOcrReview(cv)
                      } else {
                        onOpenCvModal(cv)
                      }
                    }}
                    title={
                      !readOnly && isReviewRequired
                        ? 'Cần duyệt văn bản OCR'
                        : undefined
                    }
                    className={`rs-session-cv-row group border-b border-slate-100 dark:border-[#222E42] hover:bg-emerald-50/20 dark:hover:bg-[#161F30]/80 cursor-pointer transition ${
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
                        className="w-10 px-3 py-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(cv.id)}
                          aria-label={`Chọn hồ sơ ${fullName}`}
                          className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="rs-session-cv-cell rs-session-cv-cell--candidate">
                      <div className="rs-session-cv-candidate-name group-hover:underline">
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <span className="truncate">{fullName}</span>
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
                            <span aria-hidden>📅</span>
                            {formatDateTime(cv.interview_schedule)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="rs-session-cv-cell rs-session-cv-cell--summary">
                      {summaryText ? (
                        <p
                          className="rs-session-cv-summary"
                          title={summaryText}
                        >
                          {summaryText}
                        </p>
                      ) : showProcessingErrorInSummary ? (
                        <div
                          className="rs-session-cv-error"
                          title={processingErrorReason}
                        >
                          <span className="rs-session-cv-error-label">
                            Lỗi xử lý
                          </span>
                          <p className="rs-session-cv-error-text">
                            {processingErrorReason}
                          </p>
                        </div>
                      ) : (
                        <span className="rs-session-cv-summary-empty">
                          Chưa có tóm tắt
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {isAiMatchSort ? (
                        matchScore !== null ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onOpenJdMatchModal?.(cv)
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer hover:brightness-95 transition ${matchBadgeCls}`}
                            title={`Xem chi tiết so sánh JD–CV (${matchAggregate === 'sum' ? 'Tổng' : 'Trung bình'} trên ${matchPairCount}/4 cặp vector)${finalScore !== null ? ` · Điểm chấm: ${finalScore.toFixed(1)}/100` : ''}`}
                          >
                            {matchAggregate === 'sum'
                              ? `${matchScore.toFixed(2)}`
                              : `${(matchScore * 100).toFixed(1)}%`}
                            <span className="opacity-70 font-normal">
                              ({matchPairCount}/4)
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            Chưa có vector
                          </span>
                        )
                      ) : finalScore !== null ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenScoreModal?.(cv)
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer hover:brightness-95 transition ${scoreBadgeCls}`}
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
                        <span className="text-xs text-slate-400 italic">
                          Chưa chấm
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {renderCvProcessingStatusBadge(procStatus)}
                    </td>
                    {!readOnly && (
                      <td
                        className="align-top"
                        style={{ textAlign: 'center', whiteSpace: 'nowrap' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onCvStatusChange ? (
                          <Select
                            id={`session-cv-status-${cv.id}`}
                            value={currentPipelineStatus}
                            options={pipelineStatusOptions}
                            labels={pipelineStatusLabels}
                            dense
                            disabled={isStatusUpdating}
                            ariaLabel={`Chuyển trạng thái hồ sơ ${fullName}`}
                            className="mx-auto min-w-[148px] max-w-[184px]"
                            onChange={(nextStatus) => {
                              if (
                                !nextStatus ||
                                nextStatus === currentPipelineStatus ||
                                isStatusUpdating
                              ) {
                                return
                              }
                              setStatusUpdatingIds((prev) =>
                                new Set(prev).add(cv.id),
                              )
                              void (async () => {
                                try {
                                  await onCvStatusChange(cv, nextStatus)
                                  const statusLabel =
                                    CV_STATUS_OPTIONS.find(
                                      (o) => o.value === nextStatus,
                                    )?.label || nextStatus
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
                                  setStatusUpdatingIds((prev) => {
                                    const next = new Set(prev)
                                    next.delete(cv.id)
                                    return next
                                  })
                                }
                              })()
                            }}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenStatusModal([cv])}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
                            title="Chuyển trạng thái hồ sơ"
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
                    )}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        total={totalCvs}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="hồ sơ"
      />
    </div>
  )
}
