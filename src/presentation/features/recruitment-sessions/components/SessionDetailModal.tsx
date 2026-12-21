// Modal xem thông tin chi tiết và mã tiếp nhận của một phiên tuyển dụng.
import { useMemo, type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  formatDate,
  formatIntakeCodeDisplay,
  formatIntakeEmailTag,
} from '../helpers'
import {
  formatSessionSalaryRange,
  getSlaUrgency,
} from '../sessionBannerUtils'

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
  const salaryLabel = useMemo(
    () =>
      session
        ? formatSessionSalaryRange(
            session.salary_min,
            session.salary_max,
            session.currency,
          )
        : null,
    [session?.currency, session?.salary_max, session?.salary_min, session],
  )

  if (!session) return null

  const slaUrgency = getSlaUrgency(session.sla_due_at)
  const deadlineUrgency = getSlaUrgency(session.application_deadline)
  const skills = session.jd_skills ?? []

  return (
    <div className="rs-modal-backdrop" onClick={onClose}>
      <div className="rs-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="rs-modal-header">
          <div>
            <h2>Chi tiết phiên tuyển dụng</h2>
            <p className="rs-modal-subtitle">
              {session.jd_role || 'Vị trí tuyển dụng'} ·{' '}
              {formatIntakeCodeDisplay(session.intake_code)}
            </p>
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
          <div className="rs-detail-grid rs-detail-grid--session-modal">
            <div className="rs-detail-item full-width">
              <div className="rs-detail-label">Vị trí & Cấp bậc</div>
              <div className="rs-detail-val">
                {session.jd_role}{' '}
                {session.jd_level ? `(${session.jd_level})` : ''}
              </div>
            </div>

            {skills.length > 0 ? (
              <div className="rs-detail-item full-width">
                <div className="rs-detail-label">Kỹ năng yêu cầu</div>
                <div className="rs-banner-skill-chips">
                  {skills.map((skill) => (
                    <span key={skill} className="rs-skill-pill">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rs-detail-item">
              <div className="rs-detail-label">Mã tiếp nhận CV</div>
              <div className="rs-detail-val mono">
                {formatIntakeCodeDisplay(session.intake_code)}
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
              <div className="rs-detail-label">HR phụ trách</div>
              <div className="rs-detail-val">
                {session.assigned_hr_name || 'Chưa phân công'}
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Hiring manager</div>
              <div className="rs-detail-val">
                {session.hiring_manager_name || '—'}
              </div>
            </div>

            {salaryLabel ? (
              <div className="rs-detail-item">
                <div className="rs-detail-label">Mức lương</div>
                <div className="rs-detail-val">{salaryLabel}</div>
              </div>
            ) : null}

            <div className="rs-detail-item">
              <div className="rs-detail-label">Chờ xử lý</div>
              <div className="rs-detail-val">
                {session.pending_cv_count ?? 0} hồ sơ
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Tổng hồ sơ</div>
              <div className="rs-detail-val">
                {session.total_cv_count ?? 0} trong phiên
              </div>
            </div>

            <div className="rs-detail-item">
              <div className="rs-detail-label">Tiến độ tuyển dụng</div>
              <div className="rs-detail-val">
                {session.hired_count || 0}/{session.headcount} đã tuyển
              </div>
            </div>

            <div
              className={`rs-detail-item rs-detail-item--urgency-${deadlineUrgency}`}
            >
              <div className="rs-detail-label">Hạn nộp hồ sơ</div>
              <div className="rs-detail-val">
                {formatDate(session.application_deadline)}
              </div>
            </div>

            <div
              className={`rs-detail-item rs-detail-item--urgency-${slaUrgency}`}
            >
              <div className="rs-detail-label">Hạn hoàn thành</div>
              <div className="rs-detail-val">{formatDate(session.sla_due_at)}</div>
            </div>
          </div>

          <div className="rs-intake-callout">
            Ứng viên gửi email ứng tuyển với tiêu đề có mã{' '}
            <code className="rs-intake-callout-code">
              [{formatIntakeEmailTag(session.intake_code)}]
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
          {session.intake_code?.trim() ? (
            <button
              type="button"
              className="rs-btn rs-btn-primary"
              onClick={() => onCopyText(session.intake_code!)}
            >
              Sao chép mã tiếp nhận
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}