import { type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { formatDate } from '../helpers'

interface SessionDetailModalProps {
  session: RecruitmentSession | null
  onClose: () => void
  onCopyText: (text: string) => void
}

export const SessionDetailModal: FC<SessionDetailModalProps> = ({
  session,
  onClose,
  onCopyText,
}) => {
  if (!session) return null

  return (
    <div className="rs-modal-backdrop" onClick={onClose}>
      <div className="rs-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="rs-modal-header">
          <div>
            <h2>Chi tiết phiên tuyển dụng</h2>
            <div
              style={{
                fontSize: '12px',
                color: '#64748b',
                marginTop: '2px',
              }}
            >
              Mã: {session.intake_code || '--'}
            </div>
          </div>
          <button
            type="button"
            className="rs-modal-close-btn"
            onClick={onClose}
          >
            &times;
          </button>
        </div>
        <div className="rs-modal-body">
          <div className="rs-detail-grid">
            <div className="rs-detail-item full-width">
              <div className="rs-detail-label">Vị trí & Cấp bậc</div>
              <div className="rs-detail-val">
                {session.jd_role}{' '}
                {session.jd_level ? `(${session.jd_level})` : ''}
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">
                Mã tiếp nhận CV (Intake Code)
              </div>
              <div className="rs-detail-val mono">
                {session.intake_code || '--'}
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Trạng thái</div>
              <div>
                {session.status === 'OPEN' ? (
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

            <div className="rs-detail-item">
              <div className="rs-detail-label">HR Phụ trách tuyển dụng</div>
              <div className="rs-detail-val">
                {session.assigned_hr_name || 'Chưa phân công'}
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Tiến độ tuyển dụng</div>
              <div className="rs-detail-val">
                {session.hired_count || 0}/{session.headcount} đã tuyển
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Hạn nộp hồ sơ</div>
              <div className="rs-detail-val">
                {formatDate(session.application_deadline)}
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Hạn cam kết SLA</div>
              <div className="rs-detail-val">
                {formatDate(session.sla_due_at)}
              </div>
            </div>
          </div>

          <div
            style={{
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              borderRadius: '8px',
              padding: '12px 14px',
              fontSize: '12px',
              color: '#475569',
            }}
          >
            Ứng viên gửi email ứng tuyển với tiêu đề có mã{' '}
            <code
              style={{
                background: 'white',
                border: '1px solid #cbd5e1',
                padding: '2px 6px',
                borderRadius: '4px',
                fontWeight: 600,
                color: '#4338ca',
              }}
            >
              [{session.intake_code || 'intake-code'}]
            </code>{' '}
            sẽ được tự động phân loại vào phiên này.
          </div>
        </div>
        <div className="rs-modal-footer">
          <button
            type="button"
            className="rs-btn rs-btn-secondary"
            onClick={onClose}
          >
            Đóng
          </button>
          {session.intake_code && (
            <button
              type="button"
              className="rs-btn rs-btn-primary"
              onClick={() => onCopyText(session.intake_code!)}
            >
              <span>📋</span> Sao chép mã Intake Code
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

