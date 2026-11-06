import { useState, type FC, type FormEvent } from 'react'
import {
  type CreateSessionPayload,
  type SessionFormOptions,
} from '@/domain/models/RecruitmentSession'

interface CreateSessionModalProps {
  isOpen: boolean
  onClose: () => void
  options: SessionFormOptions
  onSubmit: (payload: CreateSessionPayload) => Promise<void>
}

export const CreateSessionModal: FC<CreateSessionModalProps> = ({
  isOpen,
  onClose,
  options,
  onSubmit,
}) => {
  const [createJdId, setCreateJdId] = useState('')
  const [createIntakeCode, setCreateIntakeCode] = useState('')
  const [createHeadcount, setCreateHeadcount] = useState(1)
  const [createAssignedHrId, setCreateAssignedHrId] = useState('')
  const [createDeadline, setCreateDeadline] = useState('')
  const [createSla, setCreateSla] = useState('')
  const [creatingSession, setCreatingSession] = useState(false)

  if (!isOpen) return null

  const handleSelectCreateJd = (jdId: string) => {
    setCreateJdId(jdId)
    const found = options.jds.find((j) => j.id === jdId)
    if (found && !createIntakeCode) {
      const slug = (found.role || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
      setCreateIntakeCode(`${slug || 'tuyen-dung'}-${new Date().getFullYear()}`)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!createJdId) return

    setCreatingSession(true)
    try {
      await onSubmit({
        jd_id: createJdId,
        assigned_hr_id: createAssignedHrId || null,
        intake_code: createIntakeCode ? createIntakeCode.trim().toLowerCase() : null,
        headcount: createHeadcount,
        application_deadline: createDeadline
          ? new Date(`${createDeadline}T23:59:59`).toISOString()
          : null,
        sla_due_at: createSla
          ? new Date(`${createSla}T23:59:59`).toISOString()
          : null,
      })
      onClose()
    } finally {
      setCreatingSession(false)
    }
  }

  return (
    <div className="rs-modal-backdrop" onClick={onClose}>
      <div className="rs-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="rs-modal-header">
          <div>
            <h2>Mở phiên tuyển dụng mới</h2>
            <div
              style={{
                fontSize: '12px',
                color: '#64748b',
                marginTop: '2px',
              }}
            >
              Tạo đợt tuyển dụng từ bản JD đã duyệt (APPROVED / COMPLETED)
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
        <form onSubmit={handleSubmit}>
          <div className="rs-modal-body">
            <div className="rs-form-group">
              <label className="rs-form-label">
                Chọn Job Description đã được duyệt{' '}
                <span className="req">*</span>
              </label>
              <select
                className="rs-form-control"
                required
                value={createJdId}
                onChange={(e) => handleSelectCreateJd(e.target.value)}
              >
                <option value="">
                  -- Chọn bản JD cần mở đợt tuyển dụng --
                </option>
                {options.jds.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.role} {j.level ? `(${j.level})` : ''} - [{j.status}]
                  </option>
                ))}
              </select>
            </div>

            <div className="rs-form-row-2">
              <div className="rs-form-group">
                <label className="rs-form-label">
                  Mã tiếp nhận CV (Intake Code){' '}
                  <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="rs-form-control"
                  placeholder="VD: flutter-mobile-q4"
                  required
                  value={createIntakeCode}
                  onChange={(e) => setCreateIntakeCode(e.target.value)}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                />
              </div>
              <div className="rs-form-group">
                <label className="rs-form-label">
                  Chỉ tiêu tuyển (Headcount) <span className="req">*</span>
                </label>
                <input
                  type="number"
                  className="rs-form-control"
                  min={1}
                  required
                  value={createHeadcount}
                  onChange={(e) =>
                    setCreateHeadcount(Number(e.target.value) || 1)
                  }
                />
              </div>
            </div>

            <div className="rs-form-group">
              <label className="rs-form-label">
                Phân công HR phụ trách phiên
              </label>
              <select
                className="rs-form-control"
                value={createAssignedHrId}
                onChange={(e) => setCreateAssignedHrId(e.target.value)}
              >
                <option value="">-- Chưa phân công (Gán sau) --</option>
                {options.hrs.map((hr) => (
                  <option key={hr.id} value={hr.id}>
                    {hr.fullname} ({hr.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="rs-form-row-2">
              <div className="rs-form-group">
                <label className="rs-form-label">
                  Hạn nhận hồ sơ ứng tuyển
                </label>
                <input
                  type="date"
                  className="rs-form-control"
                  value={createDeadline}
                  onChange={(e) => setCreateDeadline(e.target.value)}
                />
              </div>
              <div className="rs-form-group">
                <label className="rs-form-label">
                  Cam kết SLA hoàn thành
                </label>
                <input
                  type="date"
                  className="rs-form-control"
                  value={createSla}
                  onChange={(e) => setCreateSla(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="rs-modal-footer">
            <button
              type="button"
              className="rs-btn rs-btn-secondary"
              onClick={onClose}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="rs-btn rs-btn-primary"
              disabled={creatingSession}
            >
              {creatingSession ? 'Đang tạo...' : 'Xác nhận tạo phiên'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

