// Form bổ sung quyền lợi, liên hệ và hướng dẫn ứng tuyển của HR Manager.
import { jdValueLabels as valueLabels } from '../../constants'

export interface HrManagerJdFormState {
  benefits: string
  contact_email: string
  contact_phone: string
  application_instructions: string
}

export interface HrManagerJdCompletionFormProps {
  form: HrManagerJdFormState
  editable: boolean
  busy: boolean
  hasWorkplace: boolean
  hasMustHaveSkills: boolean
  empType?: string | null
  workMode?: string | null
  workLocation?: string | null
  onChangeField: (key: keyof HrManagerJdFormState, value: string) => void
}

export function HrManagerJdCompletionForm({
  form,
  editable,
  busy,
  hasWorkplace,
  hasMustHaveSkills,
  empType,
  workMode,
  workLocation,
  onChangeField,
}: HrManagerJdCompletionFormProps) {
  return (
    <div className="jd-main-fields">
      {/* 01. Điều kiện làm việc (read-only từ HM) */}
      <section>
        <h3>
          <span>01</span> Điều kiện làm việc
        </h3>
        {(!hasWorkplace || !hasMustHaveSkills) && (
          <div role="alert" className="jd-error" style={{ marginBottom: '12px' }}>
            Hiring Manager chưa điền đủ thông tin bắt buộc (
            {[
              !hasWorkplace && 'Loại hình / Hình thức / Địa điểm làm việc',
              !hasMustHaveSkills && 'Ít nhất 1 kỹ năng bắt buộc',
            ]
              .filter(Boolean)
              .join(', ')}
            ). Hãy bấm <strong>Yêu cầu chỉnh sửa</strong> để Hiring Manager bổ sung
            trước khi hoàn thiện.
          </div>
        )}
        <div className="jd-two-fields">
          <label>
            Loại hình công việc
            <input
              type="text"
              readOnly
              disabled
              value={(empType && valueLabels[empType]) || empType || 'Chưa thiết lập'}
            />
          </label>
          <label>
            Hình thức làm việc
            <input
              type="text"
              readOnly
              disabled
              value={(workMode && valueLabels[workMode]) || workMode || 'Chưa thiết lập'}
            />
          </label>
        </div>
        <label>
          Địa điểm làm việc
          <input
            type="text"
            readOnly
            disabled
            value={workLocation || 'Chưa thiết lập'}
          />
        </label>
      </section>

      {/* 02. Quyền lợi & đãi ngộ */}
      <section>
        <h3>
          <span>02</span> Quyền lợi & đãi ngộ
        </h3>
        <label>
          Quyền lợi dành cho ứng viên <em>*</em>
          <textarea
            rows={6}
            maxLength={20000}
            value={form.benefits}
            disabled={!editable || busy}
            onChange={(e) => onChangeField('benefits', e.target.value)}
            placeholder="Bảo hiểm, thưởng tháng 13, nghỉ phép, đào tạo và các chính sách đãi ngộ..."
          />
        </label>
      </section>

      {/* 03. Tiếp nhận hồ sơ & Liên hệ */}
      <section>
        <h3>
          <span>03</span> Tiếp nhận hồ sơ & Liên hệ
        </h3>
        <div className="jd-two-fields">
          <label>
            Email liên hệ <em>*</em>
            <input
              type="email"
              maxLength={255}
              value={form.contact_email}
              disabled={!editable || busy}
              onChange={(e) => onChangeField('contact_email', e.target.value)}
              placeholder="hr@company.com"
            />
          </label>
          <label>
            Số điện thoại liên hệ
            <input
              type="tel"
              maxLength={30}
              value={form.contact_phone}
              disabled={!editable || busy}
              onChange={(e) => onChangeField('contact_phone', e.target.value)}
              placeholder="+84 912 345 678"
            />
          </label>
        </div>
        <label>
          Hướng dẫn ứng tuyển <em>*</em>
          <textarea
            rows={3}
            maxLength={10000}
            value={form.application_instructions}
            disabled={!editable || busy}
            onChange={(e) =>
              onChangeField('application_instructions', e.target.value)
            }
            placeholder="Hướng dẫn ứng viên cách gửi CV..."
          />
        </label>
      </section>
    </div>
  )
}
