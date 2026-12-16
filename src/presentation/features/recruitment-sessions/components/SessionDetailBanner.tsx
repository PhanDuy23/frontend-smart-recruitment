import { type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { getJdLevelBadgeClass } from '@/presentation/features/job-descriptions/constants'
import { formatDate } from '../helpers'

interface SessionDetailBannerProps {
  activeSession: RecruitmentSession
  onOpenJdModal: (session: RecruitmentSession) => void
  onBackToSessions: () => void
  onUploadCv?: () => void
  disableUploadCv?: boolean
}

export const SessionDetailBanner: FC<SessionDetailBannerProps> = ({
  activeSession,
  onOpenJdModal,
  onBackToSessions,
  onUploadCv,
  disableUploadCv = false,
}) => {
  return (
    <div className="rs-session-banner">
        <div className="rs-banner-left">
          <div className="rs-banner-info">
            <h2>
              <span>{activeSession.jd_role || 'Vị trí tuyển dụng'}</span>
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
            </h2>
            <div className="rs-banner-meta">
              <span>
                Mã:{' '}
                <code className="rs-card-code">
                  #{activeSession.intake_code || 'no-code'}
                </code>
              </span>
              <span>
                Tiến độ tuyển:{' '}
                <strong>
                  {activeSession.hired_count || 0}/{activeSession.headcount} đã tuyển
                </strong>
              </span>
              <span>
                Hạn nộp:{' '}
                <strong>{formatDate(activeSession.application_deadline)}</strong>
              </span>
              <span>
                Hạn hoàn thành: <strong>{formatDate(activeSession.sla_due_at)}</strong>
              </span>
              <span>
                HR phụ trách:{' '}
                <strong>
                  {activeSession.assigned_hr_name || 'Chưa phân công'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onUploadCv && !disableUploadCv && (
            <button
              type="button"
              className="rs-btn rs-btn-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                padding: '8px 14px',
                whiteSpace: 'nowrap',
              }}
              onClick={onUploadCv}
            >
              <svg
                style={{ width: '14px', height: '14px' }}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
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
          )}
          <button
            type="button"
            className="rs-btn rs-btn-secondary"
            onClick={() => onOpenJdModal(activeSession)}
          >
            Xem JD
          </button>
          <button
            type="button"
            className="rs-back-btn"
            onClick={onBackToSessions}
          >
            <span>&larr;</span> Quay lại danh sách phiên
          </button>
        </div>
    </div>
  )
}
