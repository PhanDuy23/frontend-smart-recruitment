// Modal tạo mới phiên tuyển dụng (chọn JD, gán HR, hạn nhận và hạn hoàn thành).
import { useState, type FC, type FormEvent } from 'react'
import {
  type CreateSessionPayload,
  type SessionFormOptions,
} from '@/domain/models/RecruitmentSession'

interface CreateSessionModalProps {
  initialHrId?: string
  isOpen: boolean
  onClose: () => void
  options: SessionFormOptions
  onSubmit: (payload: CreateSessionPayload) => Promise<void>
}

export const CreateSessionModal: FC<CreateSessionModalProps> = ({
  isOpen,
  onClose,
  options,
  initialHrId,
  onSubmit,
}) => {
  const [createJdId, setCreateJdId] = useState('')
  const [createIntakeCode, setCreateIntakeCode] = useState('')
  const [createHeadcount, setCreateHeadcount] = useState('1')
  const [hrChoice, setCreateAssignedHrId] = useState<string | undefined>()
  const preferredHr = hrChoice ?? initialHrId
  const createAssignedHrId = options.hrs.some((hr) => hr.id === preferredHr)
    ? preferredHr
    : ''
  const [createDeadline, setCreateDeadline] = useState('')
  const [createSla, setCreateSla] = useState('')
  const [creatingSession, setCreatingSession] = useState(false)

  if (!isOpen) return null

  const normalizeSlug = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')

  const toLocalDateEndOfDay = (dateStr: string) => {
    if (!dateStr) return null
    const [year, month, day] = dateStr.split('-').map(Number)
    if (!year || !month || !day) return null
    const d = new Date(year, month - 1, day, 23, 59, 59)
    return d.toISOString()
  }

  const handleSelectCreateJd = (jdId: string) => {
    setCreateJdId(jdId)
    const found = options.jds.find((j) => j.id === jdId)
    if (found && !createIntakeCode) {
      const slug = normalizeSlug(found.role || '')
      setCreateIntakeCode(`${slug || 'tuyen-dung'}-${new Date().getFullYear()}`)
    }
  }

  const isDateRangeInvalid = Boolean(
    createDeadline && createSla && createSla < createDeadline,
  )

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!createJdId || isDateRangeInvalid) return

    setCreatingSession(true)
    try {
      await onSubmit({
        jd_id: createJdId,
        assigned_hr_id: createAssignedHrId || null,
        intake_code: createIntakeCode ? createIntakeCode.trim().toLowerCase() : null,
        headcount: Math.max(1, parseInt(createHeadcount, 10) || 1),
        application_deadline: toLocalDateEndOfDay(createDeadline),
        sla_due_at: toLocalDateEndOfDay(createSla),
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
              <label htmlFor="rs-create-jd-select" className="rs-form-label">
                Job Description <span className="req">*</span>
              </label>
              <select
                id="rs-create-jd-select"
                className="rs-form-control"
                required
                value={createJdId}
                onChange={(e) => handleSelectCreateJd(e.target.value)}
              >
                <option value="">-- Chọn JD --</option>
                {options.jds.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.role} {j.level ? `(${j.level})` : ''} - [{j.status}]
                  </option>
                ))}
              </select>
            </div>

            <div className="rs-form-row-2">
              <div className="rs-form-group">
                <label htmlFor="rs-create-intake-code" className="rs-form-label">
                  Mã tiếp nhận CV <span className="req">*</span>
                </label>
                <input
                  id="rs-create-intake-code"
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
                <label htmlFor="rs-create-headcount" className="rs-form-label">
                  Chỉ tiêu tuyển <span className="req">*</span>
                </label>
                <input
                  id="rs-create-headcount"
                  type="number"
                  className="rs-form-control"
                  min={1}
                  required
                  value={createHeadcount}
                  onChange={(e) => setCreateHeadcount(e.target.value)}
                />
              </div>
            </div>

            <div className="rs-form-group">
              <label htmlFor="rs-create-assigned-hr" className="rs-form-label">
                HR phụ trách
              </label>
              <select
                id="rs-create-assigned-hr"
                className="rs-form-control"
                value={createAssignedHrId}
                onChange={(e) => setCreateAssignedHrId(e.target.value)}
              >
                <option value="">-- Chưa phân công --</option>
                {options.hrs.map((hr) => (
                  <option key={hr.id} value={hr.id}>
                    {hr.fullname} ({hr.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="rs-form-row-2">
              <div className="rs-form-group">
                <label htmlFor="rs-create-deadline" className="rs-form-label">
                  Hạn nhận hồ sơ
                </label>
                <input
                  id="rs-create-deadline"
                  type="date"
                  className="rs-form-control"
                  value={createDeadline}
                  onChange={(e) => setCreateDeadline(e.target.value)}
                />
              </div>
              <div className="rs-form-group">
                <label htmlFor="rs-create-sla" className="rs-form-label">
                  Hạn hoàn thành
                </label>
                <input
                  id="rs-create-sla"
                  type="date"
                  className="rs-form-control"
                  min={createDeadline || undefined}
                  value={createSla}
                  onChange={(e) => setCreateSla(e.target.value)}
                  aria-invalid={isDateRangeInvalid}
                />
              </div>
            </div>
            {isDateRangeInvalid && (
              <p
                role="alert"
                className="-mt-2 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                Hạn hoàn thành phải lớn hơn hoặc bằng hạn nhận hồ sơ.
              </p>
            )}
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
              disabled={creatingSession || isDateRangeInvalid}
            >
              {creatingSession ? 'Đang tạo...' : 'Xác nhận tạo phiên'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

