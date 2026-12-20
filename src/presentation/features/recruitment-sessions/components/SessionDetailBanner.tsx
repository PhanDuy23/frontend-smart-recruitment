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

export const SessionDetailBanner: FC<SessionDetailBannerProps> = ({
  activeSession,
  onOpenJdModal,
  onOpenSessionDetail,
  onBackToSessions,
  onUploadCv,
  disableUploadCv = false,
}) => {
  const hired = activeSession.hired_count || 0
  const headcount = activeSession.headcount || 1
  const progressPercent = Math.min(
    100,
    Math.round((hired / Math.max(1, headcount)) * 100),
  )
  const pendingCount = activeSession.pending_cv_count || 0
  const totalCvCount = activeSession.total_cv_count || 0
  const slaUrgency = getSlaUrgency(activeSession.sla_due_at)
  const deadlineUrgency = getSlaUrgency(activeSession.application_deadline)

  const salaryLabel = useMemo(
    () =>
      formatSessionSalaryRange(
        activeSession.salary_min,
        activeSession.salary_max,
        activeSession.currency,
      ),
    [activeSession.currency, activeSession.salary_max, activeSession.salary_min],
  )

  const crumbLabel =
    activeSession.jd_role?.trim() ||
    formatIntakeCodeDisplay(activeSession.intake_code) ||
    'Chi tiết phiên'

  return (
    <div className="rs-session-detail-stack space-y-3">
      <nav className="rs-session-crumb" aria-label="Điều hướng phiên tuyển dụng">
        <button type="button" className="rs-session-crumb-link" onClick={onBackToSessions}>
          Phiên tuyển dụng
        </button>
        <span className="rs-session-crumb-sep" aria-hidden>
          /
        </span>
        <span className="rs-session-crumb-current" title={crumbLabel}>
          {crumbLabel}
        </span>
      </nav>

      <div className="rs-session-banner rs-session-banner--detail">
        <div className="rs-banner-main">
          <div className="rs-banner-title-row">
            <h1 className="rs-banner-title">
              {activeSession.jd_role || 'Vị trí tuyển dụng'}
            </h1>
            <div className="rs-banner-title-badges">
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
            </div>
          </div>

          <div className="rs-banner-secondary-meta">
            <span>
              Mã tiếp nhận{' '}
              <code className="rs-card-code">
                {formatIntakeCodeDisplay(activeSession.intake_code)}
              </code>
            </span>
            {activeSession.hiring_manager_name ? (
              <span>
                HM: <strong>{activeSession.hiring_manager_name}</strong>
              </span>
            ) : null}
            {activeSession.assigned_hr_name ? (
              <span>
                HR: <strong>{activeSession.assigned_hr_name}</strong>
              </span>
            ) : (
              <span className="rs-banner-meta-warn">Chưa phân công HR</span>
            )}
            {salaryLabel ? (
              <span className="rs-banner-meta-salary">
                Lương: <strong>{salaryLabel}</strong>
              </span>
            ) : null}
          </div>

          <div className="rs-banner-kpi-grid rs-banner-kpi-grid--detail">
            <div
              className={`rs-banner-kpi rs-banner-kpi--pending ${pendingCount > 0 ? 'has-alert' : 'is-idle'}`}
            >
              <span className="rs-banner-kpi-label">Chờ xử lý</span>
              <span className="rs-banner-kpi-value rs-banner-kpi-value--lg">
                {pendingCount}
              </span>
              {pendingCount > 0 ? (
                <span className="rs-banner-kpi-hint">hồ sơ cần quyết định</span>
              ) : null}
            </div>

            <div className="rs-banner-kpi rs-banner-kpi--progress">
              <span className="rs-banner-kpi-label">Tiến độ tuyển</span>
              <span className="rs-banner-kpi-value">
                <strong>
                  {hired}/{headcount}
                </strong>{' '}
                đã tuyển
              </span>
              <div className="rs-progress-track rs-banner-progress-track">
                <div
                  className={`rs-progress-fill ${progressPercent === 100 ? 'done' : ''}`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="rs-banner-kpi rs-banner-kpi--compact">
              <span className="rs-banner-kpi-label">Tổng hồ sơ</span>
              <span className="rs-banner-kpi-value rs-banner-kpi-value--md">
                {totalCvCount}
              </span>
            </div>

            <div
              className={`rs-banner-kpi rs-banner-kpi--compact rs-banner-kpi--sla rs-banner-kpi--sla-${slaUrgency}`}
            >
              <span className="rs-banner-kpi-label">Hạn hoàn thành</span>
              <span className="rs-banner-kpi-value">
                <strong>{formatDate(activeSession.sla_due_at)}</strong>
              </span>
              {slaUrgency === 'overdue' ? (
                <span className="rs-banner-kpi-alert">Quá hạn SLA</span>
              ) : slaUrgency === 'soon' ? (
                <span className="rs-banner-kpi-alert rs-banner-kpi-alert--amber">
                  Sắp đến hạn
                </span>
              ) : null}
            </div>

            <div
              className={`rs-banner-kpi rs-banner-kpi--compact rs-banner-kpi--deadline rs-banner-kpi--sla-${deadlineUrgency}`}
            >
              <span className="rs-banner-kpi-label">Hạn nộp hồ sơ</span>
              <span className="rs-banner-kpi-value">
                <strong>{formatDate(activeSession.application_deadline)}</strong>
              </span>
              {deadlineUrgency === 'overdue' ? (
                <span className="rs-banner-kpi-alert">Quá hạn nộp</span>
              ) : deadlineUrgency === 'soon' ? (
                <span className="rs-banner-kpi-alert rs-banner-kpi-alert--amber">
                  Sắp hết hạn nộp
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="rs-banner-actions" aria-label="Thao tác phiên">
          {onUploadCv && !disableUploadCv ? (
            <button
              type="button"
              className="rs-btn rs-btn-primary"
              onClick={onUploadCv}
            >
              <svg
                className="rs-btn-icon"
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
          {onOpenSessionDetail ? (
            <button
              type="button"
              className="rs-btn rs-btn-secondary"
              onClick={() => onOpenSessionDetail(activeSession)}
            >
              Chi tiết phiên
            </button>
          ) : null}
          <button
            type="button"
            className="rs-btn rs-btn-secondary"
            onClick={() => onOpenJdModal(activeSession)}
          >
            Xem JD
          </button>
        </div>
      </div>
    </div>
  )
}