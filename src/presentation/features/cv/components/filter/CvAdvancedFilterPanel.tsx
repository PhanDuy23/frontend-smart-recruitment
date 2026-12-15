import { GENDERS, type Gender } from '@/domain/models/CV'
import { GENDER_LABELS, type CVFilterFormState } from '../../cvHelpers'
import { Field, Section, Select, TagInput, inputCls } from './CvFilterPrimitives'

export interface CvAdvancedFilterPanelProps {
  draft: CVFilterFormState
  errors: Record<string, string>
  hasErrors: boolean
  onPatchDraft: (patch: Partial<CVFilterFormState>) => void
  onResetDraft: () => void
  onClose: () => void
  onApply: () => void
}

export function CvAdvancedFilterPanel({
  draft,
  errors,
  hasErrors,
  onPatchDraft,
  onResetDraft,
  onClose,
  onApply,
}: CvAdvancedFilterPanelProps) {
  return (
    <div className="animate-in fade-in slide-in-from-top-2 duration-200 rounded-3xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xl">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {/* CV */}
        <Section title="Hồ sơ CV">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Vị trí / Tiêu đề" htmlFor="f-title" className="col-span-2">
              <input
                id="f-title"
                className={inputCls}
                value={draft.title}
                onChange={(e) => onPatchDraft({ title: e.target.value })}
                placeholder="VD: Backend Developer"
              />
            </Field>
            <Field label="Cấp bậc" htmlFor="f-level" className="col-span-2">
              <input
                id="f-level"
                className={inputCls}
                value={draft.cvLevelName}
                onChange={(e) => onPatchDraft({ cvLevelName: e.target.value })}
                placeholder="VD: Senior, Junior…"
              />
            </Field>
            <Field
              label="KN tối thiểu (năm)"
              htmlFor="f-min-years"
              error={errors.minTotalYears}
            >
              <input
                id="f-min-years"
                type="number"
                min={0}
                step={0.5}
                className={`${inputCls} ${errors.minTotalYears ? 'border-rose-400 focus:border-rose-500' : ''}`}
                value={draft.minTotalYears}
                onChange={(e) => onPatchDraft({ minTotalYears: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field
              label="KN tối đa (năm)"
              htmlFor="f-max-years"
              error={errors.maxTotalYears}
            >
              <input
                id="f-max-years"
                type="number"
                min={0}
                step={0.5}
                className={`${inputCls} ${errors.maxTotalYears ? 'border-rose-400 focus:border-rose-500' : ''}`}
                value={draft.maxTotalYears}
                onChange={(e) => onPatchDraft({ maxTotalYears: e.target.value })}
                placeholder="∞"
              />
            </Field>
          </div>
        </Section>

        {/* Dates */}
        <Section title="Thời gian">
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Tạo từ ngày"
              htmlFor="f-created-from"
              error={errors.createdFrom}
            >
              <input
                id="f-created-from"
                type="date"
                className={`${inputCls} ${errors.createdFrom || errors.createdTo ? 'border-amber-300' : ''}`}
                value={draft.createdFrom}
                onChange={(e) => onPatchDraft({ createdFrom: e.target.value })}
              />
            </Field>
            <Field
              label="Tạo đến ngày"
              htmlFor="f-created-to"
              error={errors.createdTo}
            >
              <input
                id="f-created-to"
                type="date"
                className={`${inputCls} ${errors.createdTo ? 'border-rose-400 focus:border-rose-500' : ''}`}
                value={draft.createdTo}
                onChange={(e) => onPatchDraft({ createdTo: e.target.value })}
              />
            </Field>
            <Field
              label="Cập nhật từ ngày"
              htmlFor="f-updated-from"
              error={errors.updatedFrom}
            >
              <input
                id="f-updated-from"
                type="date"
                className={`${inputCls} ${errors.updatedFrom || errors.updatedTo ? 'border-amber-300' : ''}`}
                value={draft.updatedFrom}
                onChange={(e) => onPatchDraft({ updatedFrom: e.target.value })}
              />
            </Field>
            <Field
              label="Cập nhật đến ngày"
              htmlFor="f-updated-to"
              error={errors.updatedTo}
            >
              <input
                id="f-updated-to"
                type="date"
                className={`${inputCls} ${errors.updatedTo ? 'border-rose-400 focus:border-rose-500' : ''}`}
                value={draft.updatedTo}
                onChange={(e) => onPatchDraft({ updatedTo: e.target.value })}
              />
            </Field>
          </div>
        </Section>

        {/* Candidate */}
        <Section title="Ứng viên">
          <div className="grid grid-cols-1 gap-3">
            <Field label="Địa chỉ" htmlFor="f-address">
              <input
                id="f-address"
                className={inputCls}
                value={draft.address}
                onChange={(e) => onPatchDraft({ address: e.target.value })}
                placeholder="VD: Hà Nội"
              />
            </Field>
            <Field label="Giới tính" htmlFor="f-gender">
              <Select<Gender>
                id="f-gender"
                value={draft.gender}
                onChange={(v) => onPatchDraft({ gender: v })}
                options={GENDERS}
                labels={GENDER_LABELS}
                placeholder="Tất cả"
              />
            </Field>
          </div>
        </Section>

        {/* Skills */}
        <Section title="Kỹ năng (phải có tất cả)">
          <div className="space-y-2">
            {draft.skills.length === 0 && (
              <p className="text-[11px] italic text-slate-400 dark:text-slate-500">
                Chưa thêm kỹ năng nào.
              </p>
            )}
            {draft.skills.map((s, i) => (
              <div key={i} className="space-y-1">
                <div className="flex items-center gap-2">
                  <input
                    id={`f-skill-name-${i}`}
                    className={`${inputCls} flex-1 ${errors[`skill_${i}_name`] ? 'border-rose-400 focus:border-rose-500' : ''}`}
                    value={s.name}
                    onChange={(e) =>
                      onPatchDraft({
                        skills: draft.skills.map((x, j) =>
                          j === i ? { ...x, name: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Tên kỹ năng, VD: Python"
                  />
                  <input
                    id={`f-skill-years-${i}`}
                    type="number"
                    min={0}
                    step={0.5}
                    className={`${inputCls} w-24 ${errors[`skill_${i}_years`] ? 'border-rose-400 focus:border-rose-500' : ''}`}
                    value={s.minYears}
                    onChange={(e) =>
                      onPatchDraft({
                        skills: draft.skills.map((x, j) =>
                          j === i ? { ...x, minYears: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="≥ năm"
                  />
                  <button
                    type="button"
                    aria-label="Xóa kỹ năng"
                    onClick={() =>
                      onPatchDraft({
                        skills: draft.skills.filter((_, j) => j !== i),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                {(errors[`skill_${i}_name`] || errors[`skill_${i}_years`]) && (
                  <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400">
                    {errors[`skill_${i}_name`] || errors[`skill_${i}_years`]}
                  </p>
                )}
              </div>
            ))}
            <button
              id="f-skill-add"
              type="button"
              onClick={() =>
                onPatchDraft({
                  skills: [...draft.skills, { name: '', minYears: '' }],
                })
              }
              className="w-full rounded-xl border border-dashed border-slate-300 dark:border-[#2E3C54] py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-[#0E1522] transition cursor-pointer"
            >
              + Thêm kỹ năng
            </button>
          </div>
        </Section>

        {/* Experience & education */}
        <Section title="Kinh nghiệm & Học vấn">
          <div className="space-y-3">
            <Field label="Công ty đã làm" htmlFor="f-companies">
              <TagInput
                id="f-companies"
                values={draft.companies}
                onChange={(v) => onPatchDraft({ companies: v })}
                placeholder="Nhập tên công ty rồi Enter"
              />
            </Field>
            <Field label="Trường / Cơ sở đào tạo" htmlFor="f-institutions">
              <TagInput
                id="f-institutions"
                values={draft.institutions}
                onChange={(v) => onPatchDraft({ institutions: v })}
                placeholder="Nhập tên trường rồi Enter"
              />
            </Field>
          </div>
        </Section>

        {/* Projects, certificates, languages */}
        <Section title="Dự án, Chứng chỉ & Ngoại ngữ">
          <div className="space-y-3">
            <Field label="Dự án" htmlFor="f-projects">
              <TagInput
                id="f-projects"
                values={draft.projects}
                onChange={(v) => onPatchDraft({ projects: v })}
                placeholder="Tên dự án rồi Enter"
              />
            </Field>
            <Field label="Chứng chỉ" htmlFor="f-certificates">
              <TagInput
                id="f-certificates"
                values={draft.certificates}
                onChange={(v) => onPatchDraft({ certificates: v })}
                placeholder="VD: AWS, IELTS…"
              />
            </Field>
            <Field label="Ngoại ngữ" htmlFor="f-languages">
              <TagInput
                id="f-languages"
                values={draft.languages}
                onChange={(v) => onPatchDraft({ languages: v })}
                placeholder="VD: English, Japanese…"
              />
            </Field>
          </div>
        </Section>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-[#1E2638] pt-4">
        <p className="text-[11px] text-slate-400 dark:text-slate-500">
          Tìm gần đúng (không phân biệt hoa thường); nhiều giá trị cùng nhóm kết
          hợp theo “HOẶC”.
        </p>
        <div className="flex items-center gap-2">
          <button
            id="f-reset"
            type="button"
            onClick={onResetDraft}
            className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] transition cursor-pointer"
          >
            Làm trống
          </button>
          <button
            id="f-cancel"
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            id="f-apply"
            type="button"
            disabled={hasErrors}
            onClick={onApply}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-40 transition cursor-pointer"
          >
            Áp dụng bộ lọc
          </button>
        </div>
      </div>
    </div>
  )
}
