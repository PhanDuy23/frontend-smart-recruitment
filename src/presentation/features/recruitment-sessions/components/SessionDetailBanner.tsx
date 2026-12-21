// Banner tóm tắt thông tin phiên đang mở (tên vị trí, trạng thái, hạn, nút thao tác).
import { useMemo, type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { getJdLevelBadgeClass } from '@/presentation/features/job-descriptions/constants'
import { formatDate, formatIntakeCodeDisplay } from '../helpers'
import {
  formatSessionSalaryRange,
  getSlaUrgency,
} from '../sessionBannerUtils'

interface SessionDetailBannerProps {
  activeSession: RecruitmentSession
  onOpenJdModal: (session: RecruitmentSession) => void
  onOpenSessionDetail?: (session: RecruitmentSession) => void
  onBackToSessions: () => void
  onUploadCv?: () => void
  disableUploadCv?: boolean
}

function getUrgencyClass(urgency: string): string {
  if (urgency === 'overdue') return 'text-rose-600 dark:text-rose-400 font-semibold'
  if (urgency === 'soon') return 'text-amber-600 dark:text-amber-400 font-semibold'
  return 'text-slate-700 dark:text-slate-200 font-semibold'
}

export const SessionDetailBanner: FC<SessionDetailBannerProps> = ({
  activeSession,
  onOpenJdModal,
  onOpenSessionDetail,
  onBackToSessions: _onBackToSessions,
  onUploadCv,
  disableUploadCv = false,
}) => {
  const hired = activeSession.hired_count || 0
  const headcount = activeSession.headcount || 1
  const progressPercent = Math.min(
    100,
    Math.round((hired / Math.max(1, headcount)) * 100),
  )
  const slaUrgency = getSlaUrgency(activeSession.sla_due_at)
  const deadlineUrgency = getSlaUrgency(activeSession.application_deadline)
  const formattedDeadline = formatDate(activeSession.application_deadline)
  const formattedSla = formatDate(activeSession.sla_due_at)

  const salaryLabel = useMemo(
    () =>
      formatSessionSalaryRange(
        activeSession.salary_min,
        activeSession.salary_max,
        activeSession.currency,
      ),
    [activeSession.currency, activeSession.salary_max, activeSession.salary_min],
  )

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        {/* Row 1: Title + Badges (left) | Horizontal Actions (right) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {activeSession.jd_role || 'Vị trí tuyển dụng'}
            </h1>
            {activeSession.jd_level ? (
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${getJdLevelBadgeClass(activeSession.jd_level)}`}
              >
                {activeSession.jd_level}
              </span>
            ) : (
              <span className="rs-card-level-tag unranked">Chưa phân cấp</span>
            )}
            {activeSession.status === 'OPEN' ? (
              <span className="rs-status-badge-dot open">
                <span className="dot" /> Đang mở
              </span>
            ) : (
              <span className="rs-status-badge-dot closed">
                <span className="dot" /> Đã kết thúc
              </span>
            )}
            <code className="rs-card-code">
              {formatIntakeCodeDisplay(activeSession.intake_code)}
            </code>
          </div>

          <div
            className="flex shrink-0 flex-wrap items-center gap-2"
            aria-label="Thao tác phiên"
          >
            {onOpenSessionDetail ? (
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                style={{ fontSize: '12px', padding: '7px 12px', whiteSpace: 'nowrap' }}
                onClick={() => onOpenSessionDetail(activeSession)}
              >
                Chi tiết phiên
              </button>
            ) : null}
            <button
              type="button"
              className="rs-btn rs-btn-secondary"
              style={{ fontSize: '12px', padding: '7px 12px', whiteSpace: 'nowrap' }}
              onClick={() => onOpenJdModal(activeSession)}
            >
              Xem JD
            </button>
            {onUploadCv && !disableUploadCv ? (
              <button
                type="button"
                className="rs-btn rs-btn-primary inline-flex items-center gap-1.5"
                style={{ fontSize: '12px', padding: '7px 14px', whiteSpace: 'nowrap' }}
                onClick={onUploadCv}
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Tải lên CV
              </button>
            ) : null}
          </div>
        </div>

        {/* Row 2: Compact inline metadata & KPI strip */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-[#1E293B] dark:text-slate-400">
          {activeSession.assigned_hr_name ? (
            <span>
              HR:{' '}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {activeSession.assigned_hr_name}
              </strong>
            </span>
          ) : (
            <span className="font-medium text-amber-600 dark:text-amber-400">
              Chưa phân công HR
            </span>
          )}
          {activeSession.hiring_manager_name ? (
            <span>
              HM:{' '}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {activeSession.hiring_manager_name}
              </strong>
            </span>
          ) : null}
          {salaryLabel ? (
            <span>
              Lương:{' '}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {salaryLabel}
              </strong>
            </span>
          ) : null}

          <span className="hidden h-3 w-px bg-slate-200 dark:bg-slate-700 sm:inline-block" aria-hidden />

          <span className="inline-flex items-center gap-2">
            <span>
              Tiến độ:{' '}
              <strong className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                {hired}/{headcount}
              </strong>
            </span>
            <span className="inline-block h-1.5 w-16 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
              <span
                className={`block h-full rounded-full ${progressPercent === 100 ? 'bg-emerald-500' : 'bg-teal-600 dark:bg-teal-400'}`}
                style={{ width: `${progressPercent}%` }}
              />
            </span>
          </span>

          <span className="hidden h-3 w-px bg-slate-200 dark:bg-slate-700 sm:inline-block" aria-hidden />

          <span>
            Hạn nộp:{' '}
            <strong className={getUrgencyClass(deadlineUrgency)}>
              {formattedDeadline}
            </strong>
          </span>
          <span>
            Hạn hoàn thành:{' '}
            <strong className={getUrgencyClass(slaUrgency)}>
              {formattedSla}
            </strong>
          </span>
        </div>
      </div>
  )
}
