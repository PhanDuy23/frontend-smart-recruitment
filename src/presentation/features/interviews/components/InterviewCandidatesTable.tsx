// Bảng danh sách ứng viên chờ/đã đặt lịch phỏng vấn và thao tác nhanh.
import type { FC } from 'react'
import { Link } from '@tanstack/react-router'
import { getCvLevelLabel, type CVDetail } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { DataTablePagination } from '@/presentation/components/table'
import { resolveCvPositionLabel } from '@/presentation/features/cv/cvHelpers'
import { formatScheduleFull } from '../utils/calendarUtils'
import { InterviewModeBadge } from './InterviewModeBadge'
import { getCandidateInterviewCategory } from '../InterviewSchedulePage'

export interface InterviewCandidatesTableProps {
  loading: boolean
  selectedSessionId: string
  cvs: CVDetail[]
  filteredCvs: CVDetail[]
  paginatedCvs: CVDetail[]
  sessionMap: Map<string, RecruitmentSession>
  canManageSchedule: boolean
  isHiringManager: boolean
  updatingStatusCvId: string | null
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  onResetFilters: () => void
  onSelectCv: (cv: CVDetail) => void
  onScheduleCv: (cv: CVDetail) => void
  onDirectInterviewDecision: (
    cv: CVDetail,
    targetStatus: 'INTERVIEW_PASSED' | 'INTERVIEW_FAILED',
  ) => void | Promise<void>
}

export const InterviewCandidatesTable: FC<InterviewCandidatesTableProps> = ({
  loading,
  selectedSessionId,
  cvs,
  filteredCvs,
  paginatedCvs,
  sessionMap,
  canManageSchedule,
  isHiringManager,
  updatingStatusCvId,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onResetFilters,
  onSelectCv,
  onScheduleCv,
  onDirectInterviewDecision,
}) => {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-stone-500 dark:text-slate-400">
          Đang tải...
        </p>
      </div>
    )
  }

  if (!selectedSessionId) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <h3 className="text-base font-bold text-stone-800 dark:text-white">
          Chọn phiên tuyển dụng
        </h3>
        <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-slate-400">
          Chọn phiên ở trên để xem lịch phỏng vấn.
        </p>
      </div>
    )
  }

  if (filteredCvs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <h3 className="text-base font-bold text-stone-800 dark:text-white">
          {cvs.length === 0
            ? 'Chưa có ứng viên vào vòng phỏng vấn'
            : 'Không có ứng viên phù hợp'}
        </h3>
        <p className="mt-1 max-w-md text-xs text-stone-500 dark:text-slate-400">
          {cvs.length === 0
            ? 'Duyệt hồ sơ từ trang Quản lý phiên tuyển dụng để xếp lịch.'
            : 'Thử từ khóa khác hoặc đổi trạng thái.'}
        </p>
        {cvs.length === 0 ? (
          <Link
            to="/recruitment-sessions"
            className="rs-btn rs-btn-primary mt-5"
            style={{ fontSize: '12px', padding: '8px 16px' }}
          >
            Tới Quản lý phiên tuyển dụng
          </Link>
        ) : (
          <button
            type="button"
            onClick={onResetFilters}
            className="rs-btn rs-btn-secondary mt-4"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-900 dark:border-slate-800 dark:bg-slate-800/40 dark:text-white">
              <th className="py-3 px-4 w-[210px]">Ứng viên</th>
              <th className="py-3 px-4">Vị trí & Phiên tuyển dụng</th>
              <th className="py-3 px-4 whitespace-nowrap">Trạng thái</th>
              <th className="py-3 px-4 whitespace-nowrap">Lịch phỏng vấn</th>
              <th className="py-3 px-4 min-w-[260px]">Đánh giá</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
            {paginatedCvs.map((cv) => {
              const candidate = cv.candidate
              const session = cv.recruitment_session_id
                ? sessionMap.get(cv.recruitment_session_id)
                : null
              const sessionLabel = session
                ? `#${session.intake_code || session.jd_role || 'Phiên'}`
                : null

              const statusLower = (cv.status || '').toLowerCase()
              const isPassed =
                statusLower === 'interview_passed' || statusLower === 'hired'
              const isFailed = statusLower === 'interview_failed'

              const category = getCandidateInterviewCategory(cv)

              return (
                <tr
                  key={cv.id}
                  className="transition-colors hover:bg-stone-50/80 dark:hover:bg-slate-800/30"
                >
                  {/* 1. Candidate Info (Click to view candidate info and CV) */}
                  <td
                    className="py-3.5 px-4 w-[210px] max-w-[220px] cursor-pointer group/cand"
                    onClick={() => onSelectCv(cv)}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <span
                        className="font-bold text-stone-900 group-hover/cand:text-emerald-600 dark:text-white dark:group-hover/cand:text-emerald-400 text-left truncate block transition-colors"
                        title={candidate?.full_name || undefined}
                      >
                        {candidate?.full_name || 'Ứng viên'}
                      </span>
                      {candidate?.email && (
                        <p
                          className="truncate text-[11px] text-stone-500 group-hover/cand:text-stone-700 dark:text-slate-400 dark:group-hover/cand:text-slate-300 transition-colors"
                          title={candidate.email}
                        >
                          {candidate.email}
                        </p>
                      )}
                      {candidate?.phone_number && (
                        <p className="truncate text-[11px] text-stone-500 group-hover/cand:text-stone-700 dark:text-slate-400 dark:group-hover/cand:text-slate-300 transition-colors">
                          {candidate.phone_number}
                        </p>
                      )}
                    </div>
                  </td>

                  {/* 2. Position & Session (Click to view candidate info and CV) */}
                  <td
                    className="py-3.5 px-4 cursor-pointer group/pos"
                    onClick={() => onSelectCv(cv)}
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-stone-800 group-hover/pos:text-emerald-600 dark:text-slate-200 dark:group-hover/pos:text-emerald-400 transition-colors">
                        {resolveCvPositionLabel(
                          cv.title,
                          candidate?.full_name,
                          session?.jd_role,
                        ) || 'Vị trí chưa cập nhật'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sessionLabel && (
                          <span
                            className="inline-flex items-center rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            title={session?.jd_role || undefined}
                          >
                            {sessionLabel}
                          </span>
                        )}
                        {getCvLevelLabel(cv) && (
                          <span className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                            {getCvLevelLabel(cv)}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* 3. Status Badge */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {category === 'INTERVIEWED' ? (
                      isPassed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Đạt phỏng vấn
                        </span>
                      ) : isFailed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                          Không đạt
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                          Đã phỏng vấn
                        </span>
                      )
                    ) : category === 'SCHEDULED' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                        Đã đặt lịch
                      </span>
                    ) : category === 'WAITING_SCHEDULE' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Chờ đặt lịch
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                        Chờ duyệt
                      </span>
                    )}
                  </td>

                  {/* 4. Lịch phỏng vấn (Thời gian + Hình thức) */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="space-y-1">
                      {cv.interview_schedule ? (
                        <span className="block text-xs font-semibold text-stone-900 dark:text-white">
                          {formatScheduleFull(cv.interview_schedule)}
                        </span>
                      ) : (
                        <span className="block text-[11px] italic text-stone-400 dark:text-slate-500">
                          Chưa có lịch hẹn
                        </span>
                      )}
                      {(cv.interview_schedule ||
                        cv.interview_mode ||
                        cv.interview_location) && (
                        <InterviewModeBadge
                          mode={cv.interview_mode}
                          location={cv.interview_location}
                        />
                      )}
                    </div>
                  </td>

                  {/* 5. Đánh giá phỏng vấn */}
                  <td className="py-3.5 px-4 min-w-[260px]">
                    {cv.note ? (
                      <p
                        className="line-clamp-2 text-[11px] leading-relaxed text-stone-600 dark:text-slate-300"
                        title={cv.note}
                      >
                        {cv.note}
                      </p>
                    ) : (
                      <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                        Chưa có đánh giá
                      </span>
                    )}
                  </td>

                  {/* 6. Actions by actor */}
                  <td
                    className="py-3.5 px-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {canManageSchedule && (
                        <button
                          type="button"
                          onClick={() => onScheduleCv(cv)}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                          title={
                            cv.interview_schedule
                              ? 'Đổi lịch phỏng vấn'
                              : 'Đặt lịch phỏng vấn'
                          }
                        >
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
                              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                          </svg>
                        </button>
                      )}

                      {isHiringManager &&
                        (() => {
                          const isScheduled = Boolean(cv.interview_schedule)
                          const hasEvaluation = Boolean(cv.note?.trim())
                          const isUpdatingRow = updatingStatusCvId === cv.id
                          const isRowPassed = statusLower === 'interview_passed'
                          const isRowFailed = statusLower === 'interview_failed'
                          const isDecided =
                            isRowPassed ||
                            isRowFailed ||
                            statusLower === 'hired'
                          const canDecide =
                            isScheduled && hasEvaluation && !isDecided
                          const decisionTitle = (nextLabel: string) =>
                            isDecided
                              ? 'Ứng viên đã có kết quả phỏng vấn'
                              : !isScheduled
                                ? 'Ứng viên chưa được đặt lịch phỏng vấn'
                                : hasEvaluation
                                  ? `Chuyển trạng thái sang ${nextLabel}`
                                  : 'Cần có đánh giá phỏng vấn trước khi chuyển trạng thái'
                          return (
                            <>
                              <button
                                type="button"
                                disabled={!canDecide || isUpdatingRow}
                                onClick={() =>
                                  void onDirectInterviewDecision(
                                    cv,
                                    'INTERVIEW_PASSED',
                                  )
                                }
                                title={decisionTitle('Đạt phỏng vấn')}
                                className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isRowPassed
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                                }`}
                              >
                                Đạt
                              </button>
                              <button
                                type="button"
                                disabled={!canDecide || isUpdatingRow}
                                onClick={() =>
                                  void onDirectInterviewDecision(
                                    cv,
                                    'INTERVIEW_FAILED',
                                  )
                                }
                                title={decisionTitle('Không đạt phỏng vấn')}
                                className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isRowFailed
                                    ? 'border-rose-600 bg-rose-600 text-white'
                                    : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50'
                                }`}
                              >
                                Trượt
                              </button>
                            </>
                          )
                        })()}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        total={filteredCvs.length}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="ứng viên"
      />
    </div>
  )
}
