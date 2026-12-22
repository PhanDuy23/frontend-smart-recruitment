// Bước 1 form tạo/sửa JD (vị trí, cấp bậc, mô tả, tự động điền AI, điều kiện làm việc).
import type { EmploymentType, WorkMode } from '@/domain/models/JD'
import { JD_LEVELS } from '../JdDocument'
import { employmentTypeLabels, workModeLabels } from '../../constants'
import type { FormState } from './HmJdFormHelpers'

export interface HmJdBasicTabProps {
  form: FormState
  editable: boolean
  busy: boolean
  isAutoFilling: boolean
  updateField: <K extends keyof FormState>(key: K, value: FormState[K]) => void
  onAutoFill: (desc: string) => void
}

export function HmJdBasicTab({
  form,
  editable,
  busy,
  isAutoFilling,
  updateField,
  onAutoFill,
}: HmJdBasicTabProps) {
  const descTrimmed = form.description.trim()
  const canAutoFill = editable && descTrimmed.length >= 10
  return (
    <div className="jd-editor-grid">
      <div className="jd-main-fields">
        {/* 01. Vị trí & cấp bậc */}
        <section>
          <h3>
            <span>01</span> Vị trí & cấp bậc
          </h3>
          <div className="jd-two-fields">
            <label>
              Vị trí tuyển dụng <em>*</em>
              <input
                value={form.role}
                maxLength={255}
                disabled={!editable || busy}
                onChange={(e) => updateField('role', e.target.value)}
                placeholder="Ví dụ: Backend Developer"
              />
            </label>
            <label>
              Cấp bậc <em>*</em>
              <select
                value={form.level}
                disabled={!editable || busy}
                onChange={(e) => updateField('level', e.target.value)}
              >
                <option value="">Chọn cấp bậc...</option>
                {form.level &&
                  !(JD_LEVELS as readonly string[]).includes(form.level) && (
                    <option value={form.level}>{form.level}</option>
                  )}
                {JD_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* 02. Mô tả công việc */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="!m-0">
              <span>02</span> Mô tả công việc
            </h3>
            {canAutoFill && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAutoFill(descTrimmed)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 dark:border-teal-800/70 bg-teal-50/80 dark:bg-teal-950/35 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100/80 dark:hover:bg-teal-900/45 transition cursor-pointer disabled:opacity-50"
              >
                {isAutoFilling ? 'Đang tự động điền...' : 'Tự động điền'}
              </button>
            )}
          </div>
          <label>
            Nhiệm vụ, yêu cầu & trách nhiệm <em>*</em>
            <textarea
              rows={8}
              maxLength={20000}
              value={form.description}
              disabled={!editable || busy}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Nhập mô tả công việc (tối thiểu 10 ký tự)..."
            />
          </label>
        </section>

        {/* 03. Điều kiện làm việc */}
        <section>
          <h3>
            <span>03</span> Điều kiện làm việc
          </h3>
          <div className="jd-two-fields">
            <label>
              Loại hình công việc <em>*</em>
              <select
                value={form.employment_type}
                disabled={!editable || busy}
                onChange={(e) =>
                  updateField(
                    'employment_type',
                    e.target.value as EmploymentType | '',
                  )
                }
              >
                <option value="">Chọn loại hình...</option>
                {Object.entries(employmentTypeLabels).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Hình thức làm việc <em>*</em>
              <select
                value={form.work_mode}
                disabled={!editable || busy}
                onChange={(e) =>
                  updateField('work_mode', e.target.value as WorkMode | '')
                }
              >
                <option value="">Chọn hình thức...</option>
                {Object.entries(workModeLabels).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Địa điểm làm việc
            {form.work_mode && form.work_mode !== 'REMOTE' ? (
              <>
                {' '}
                <em>*</em>
              </>
            ) : null}
            <textarea
              rows={2}
              maxLength={2000}
              value={form.work_location}
              disabled={!editable || busy}
              onChange={(e) => updateField('work_location', e.target.value)}
              placeholder="Ví dụ: Tầng 8, Tòa nhà Innovation, 123 Duy Tân, Cầu Giấy, Hà Nội"
            />
          </label>
        </section>
      </div>
    </div>
  )
}
