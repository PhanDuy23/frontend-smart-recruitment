import { type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { formatDate, getHrInitial } from '../helpers'

interface SessionCardListProps {
  loadingSessions: boolean
  filteredSessions: RecruitmentSession[]
  isHrManager: boolean
  onOpenSessionCvs: (sessionId: string) => void
  onCloseSession: (session: RecruitmentSession) => void
}

export const SessionCardList: FC<SessionCardListProps> = ({
  loadingSessions,
  filteredSessions,
  isHrManager,
  onOpenSessionCvs,
  onCloseSession,
}) => {
  if (loadingSessions) {
    return (
      <div className="rs-cards-grid">
        <div className="rs-empty-state">
          <div className="rs-empty-state-icon">⏳</div>
          <h3>Đang tải danh sách phiên tuyển dụng...</h3>
        </div>
      </div>
    )
  }

  if (filteredSessions.length === 0) {
    return (
      <div className="rs-cards-grid">
        <div className="rs-empty-state">
          <div className="rs-empty-state-icon">🔍</div>
          <h3>Không tìm thấy phiên tuyển dụng nào</h3>
          <p>Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rs-cards-grid">
      {filteredSessions.map((s) => {
        const hrInitial = getHrInitial(s.assigned_hr_name)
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
                  <span className="rs-card-level-tag">{s.jd_level}</span>
                ) : (
                  <span className="rs-card-level-tag unranked">
                    Chưa phân cấp
                  </span>
                )}
                <span className="rs-card-code">
                  #{s.intake_code || 'no-code'}
                </span>
              </div>

              {/* Dòng 3: Hạn hồ sơ - SLA */}
              <div className="rs-card-dates-row">
                <span>
                  Hạn hồ sơ: <strong>{formatDate(s.application_deadline)}</strong>
                </span>
                <span className="rs-dates-sep">•</span>
                <span>
                  SLA: <strong>{formatDate(s.sla_due_at)}</strong>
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
                  <>
                    <div className="rs-mini-avatar">{hrInitial}</div>
                    <span style={{ fontSize: '11.5px', fontWeight: 500 }}>
                      {s.assigned_hr_name}
                    </span>
                  </>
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
                <button
                  type="button"
                  className="rs-card-cv-counter"
                  onClick={() => onOpenSessionCvs(s.id)}
                  title="Xem danh sách hồ sơ ứng tuyển"
                >
                  {pendingCount} CV chờ duyệt &rarr;
                </button>
                {isHrManager && s.status === 'OPEN' && (
                  <button
                    type="button"
                    className="rs-action-btn-finish"
                    onClick={() => onCloseSession(s)}
                    title="Kết thúc phiên"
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

