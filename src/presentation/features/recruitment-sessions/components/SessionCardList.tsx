import { type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { getJdLevelBadgeClass } from '@/presentation/features/job-descriptions/constants'
import { formatDate, formatIntakeCodeDisplay } from '../helpers'

interface SessionCardListProps {
  loadingSessions: boolean
  filteredSessions: RecruitmentSession[]
  isHrManager: boolean
  onOpenSessionCvs: (sessionId: string) => void
  onOpenSessionDetail?: (session: RecruitmentSession) => void
  onCloseSession: (session: RecruitmentSession) => void
}

export const SessionCardList: FC<SessionCardListProps> = ({
  loadingSessions,
  filteredSessions,
  isHrManager,
  onOpenSessionCvs,
  onOpenSessionDetail,
  onCloseSession,
}) => {
  if (loadingSessions) {
    return (
      <div className="rs-cards-grid">
        <div className="rs-empty-state">
          <div className="rs-empty-state-icon">⏳</div>
          <h3>Đang tải...</h3>
        </div>
      </div>
    )
  }

  if (filteredSessions.length === 0) {
    return (
      <div className="rs-cards-grid">
        <div className="rs-empty-state">
          <div className="rs-empty-state-icon">🔍</div>
          <h3>Không có phiên tuyển dụng phù hợp</h3>
          <p>Thử từ khóa khác hoặc xóa bộ lọc.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rs-cards-grid">
      {filteredSessions.map((s) => {
        const hired = s.hired_count || 0
        const progressPercent = Math.min(
          100,
          Math.round((hired / Math.max(1, s.headcount)) * 100),
        )
        const pendingCount = s.pending_cv_count || 0

        return (
          <div
            key={s.id}
            className="rs-session-card"
            onClick={() => onOpenSessionCvs(s.id)}
          >
            <div>
              {/* Dòng 1: Title - Status */}
              <div className="rs-card-top-row">
                <h3 className="rs-card-title">
                  {s.jd_role || 'Vị trí tuyển dụng'}
                </h3>
                {s.status === 'OPEN' ? (
                  <span className="rs-status-badge-dot open">
                    <span className="dot" /> Đang mở
                  </span>
                ) : (
                  <span className="rs-status-badge-dot closed">
                    <span className="dot" /> Đã kết thúc
                  </span>
                )}
              </div>

              {/* Dòng 2: Level - Intake Code */}
              <div className="rs-card-subtitle">
                {s.jd_level ? (
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${getJdLevelBadgeClass(s.jd_level)}`}
                  >
                    {s.jd_level}
                  </span>
                ) : (
                  <span className="rs-card-level-tag unranked">
                    Chưa phân cấp
                  </span>
                )}
                <span className="rs-card-code">
                  {formatIntakeCodeDisplay(s.intake_code)}
                </span>
              </div>

              {/* Dòng 3: Hạn hồ sơ - Hạn hoàn thành */}
              <div className="rs-card-dates-row">
                <span>
                  Hạn hồ sơ: <strong>{formatDate(s.application_deadline)}</strong>
                </span>
                <span className="rs-dates-sep">•</span>
                <span>
                  Hạn hoàn thành: <strong>{formatDate(s.sla_due_at)}</strong>
                </span>
              </div>

              {/* Progress Section */}
              <div className="rs-card-progress-section">
                <div className="rs-progress-header">
                  <span className="rs-progress-label">Tiến độ tuyển dụng</span>
                  <span className="rs-progress-stat">
                    <strong>
                      {hired}/{s.headcount}
                    </strong>{' '}
                    đã tuyển
                  </span>
                </div>
                <div className="rs-progress-track">
                  <div
                    className={`rs-progress-fill ${progressPercent === 100 ? 'done' : ''}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Card Footer: HR & "x CV chờ duyệt" & Kết thúc */}
            <div
              className="rs-card-footer"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="rs-card-footer-left">
                {s.assigned_hr_name ? (
                  <span style={{ fontSize: '11.5px', fontWeight: 500 }}>
                    {s.assigned_hr_name}
                  </span>
                ) : (
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#a8a29e',
                      fontStyle: 'italic',
                    }}
                  >
                    Chưa gán HR
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                {onOpenSessionDetail ? (
                  <button
                    type="button"
                    className="rs-card-detail-link"
                    onClick={() => onOpenSessionDetail(s)}
                  >
                    Chi tiết
                  </button>
                ) : null}
                <button
                  type="button"
                  className="rs-card-cv-counter"
                  onClick={() => onOpenSessionCvs(s.id)}
                >
                  {pendingCount} CV chờ duyệt &rarr;
                </button>
                {isHrManager && s.status === 'OPEN' && (
                  <button
                    type="button"
                    className="rs-action-btn-finish"
                    onClick={() => onCloseSession(s)}
                  >
                    Kết thúc
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

