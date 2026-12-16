import type { Dispatch, SetStateAction } from 'react'
import type {
  LanguageRequirementType,
  RequiredDegree,
  SkillProficiency,
} from '@/domain/models/HmJd'
import { roundToHalfYear } from '@/shared/experience'
import {
  DomainMultiCombobox,
  TechnicalFocusMultiCombobox,
} from '../JdDomainFocusFields'
import {
  SCORING_WEIGHT_FIELDS,
  degreeLabels,
  languageMinLevelLabels,
  languageRequirementTypeLabels,
  proficiencyLabels,
  sumScoringWeightsPercent,
} from '../../constants'
import { TagInputRow, type FormState } from './HmJdFormHelpers'
import { SkillOrGroupsPanel } from './SkillOrGroupsPanel'

const WEIGHT_BAR_COLORS: Record<keyof FormState['scoring_weights'], string> = {
  tech_skills: '#0D9488',
  experience_depth: '#2563EB',
  domain_semantic: '#7C3AED',
  education: '#D97706',
  language_cert: '#EC4899',
}

export interface HmJdExpertiseTabProps {
  form: FormState
  setForm: Dispatch<SetStateAction<FormState>>
  updateField: <K extends keyof FormState>(key: K, value: FormState[K]) => void
  editable: boolean
  busy: boolean
  isAutoFilling: boolean
  hasAiExtracted: boolean
  descTrimmed: string
  mustSkillDraft: string
  setMustSkillDraft: (v: string) => void
  mustProfDraft: SkillProficiency
  setMustProfDraft: (v: SkillProficiency) => void
  niceSkillDraft: string
  setNiceSkillDraft: (v: string) => void
  majorDraft: string
  setMajorDraft: (v: string) => void
  certReqDraft: string
  setCertReqDraft: (v: string) => void
  certPrefDraft: string
  setCertPrefDraft: (v: string) => void
  onAutoFill: (desc: string) => void
  addMustHaveSkills: () => void
  addNiceToHaveSkills: () => void
  addStringTags: (
    key: 'domains' | 'preferred_majors' | 'cert_required' | 'cert_preferred',
    raw: string,
    max: number,
    clear: () => void,
  ) => void
  toggleTechnicalFocus: (val: string) => void
}

export function HmJdExpertiseTab({
  form,
  setForm,
  updateField,
  editable,
  busy,
  isAutoFilling,
  hasAiExtracted,
  descTrimmed,
  mustSkillDraft,
  setMustSkillDraft,
  mustProfDraft,
  setMustProfDraft,
  niceSkillDraft,
  setNiceSkillDraft,
  majorDraft,
  setMajorDraft,
  certReqDraft,
  setCertReqDraft,
  certPrefDraft,
  setCertPrefDraft,
  onAutoFill,
  addMustHaveSkills,
  addNiceToHaveSkills,
  addStringTags,
  toggleTechnicalFocus,
}: HmJdExpertiseTabProps) {
  return (
    <div className="jd-editor-grid">
      <div className="jd-main-fields">
        {/* AI Extraction Status Banner */}
        {editable && (
          <div className="mb-5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              {isAutoFilling ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent shrink-0" />
                  <span className="font-semibold text-emerald-800 dark:text-emerald-200">
                    Đang trích xuất thông tin chuyên môn...
                  </span>
                </>
              ) : hasAiExtracted ? (
                <span className="text-emerald-800 dark:text-emerald-200">
                  Đã trích xuất từ mô tả — kiểm tra và chỉnh sửa bên dưới.
                </span>
              ) : descTrimmed.length >= 10 ? (
                <span className="text-slate-700 dark:text-slate-300">
                  Có thể trích xuất tự động từ mô tả hoặc nhập thủ công.
                </span>
              ) : (
                <span className="text-slate-600 dark:text-slate-400">
                  Nhập tối thiểu 10 ký tự ở <strong>Bước 1</strong> để trích xuất tự động.
                </span>
              )}
            </div>
            {descTrimmed.length >= 10 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAutoFill(descTrimmed)}
                className="shrink-0 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer disabled:opacity-45"
              >
                {isAutoFilling
                  ? 'Đang phân tích...'
                  : hasAiExtracted
                    ? '↻ Phân tích lại (AI)'
                    : 'Trích xuất từ mô tả (AI)'}
              </button>
            )}
          </div>
        )}

        {/* 01. Kỹ năng phân tầng & Khoảng kinh nghiệm */}
        <section>
          <h3>
            <span>01</span> Kỹ năng & kinh nghiệm
          </h3>

          {/* Must-have skills */}
          <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Kỹ năng bắt buộc (Must-have){' '}
                <em className="text-rose-500 not-italic">*</em>
              </span>
              <span className="text-[11px] text-slate-400">
                {form.must_have_skills.length}/100
              </span>
            </div>

            {editable && (
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2 items-center">
                <input
                  type="text"
                  value={mustSkillDraft}
                  disabled={busy}
                  onChange={(e) => setMustSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addMustHaveSkills()
                    }
                  }}
                  placeholder="VD: Python, FastAPI, PostgreSQL"
                />
                <select
                  aria-label="Mức thành thạo tối thiểu"
                  value={mustProfDraft}
                  disabled={busy}
                  onChange={(e) =>
                    setMustProfDraft(e.target.value as SkillProficiency)
                  }
                >
                  {Object.entries(proficiencyLabels).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || !mustSkillDraft.trim()}
                  onClick={addMustHaveSkills}
                  className="shrink-0 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer disabled:opacity-45 whitespace-nowrap"
                >
                  + Thêm
                </button>
              </div>
            )}

            {form.must_have_skills.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {form.must_have_skills.map((sk, idx) => (
                  <div
                    key={`${sk.canonical}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-1 text-xs"
                  >
                    <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                      {sk.name}
                    </span>
                    {editable ? (
                      <select
                        aria-label={`Mức độ của ${sk.name}`}
                        value={sk.min_proficiency || ''}
                        disabled={busy}
                        onChange={(e) => {
                          const val = (e.target.value ||
                            null) as SkillProficiency | null
                          setForm((prev) => ({
                            ...prev,
                            must_have_skills: prev.must_have_skills.map(
                              (item, i) =>
                                i === idx
                                  ? { ...item, min_proficiency: val }
                                  : item,
                            ),
                          }))
                        }}
                        style={{ width: 'auto' }}
                        className="!py-0.5 !px-1.5 !text-[11px] !rounded border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                      >
                        <option value="">Mọi mức</option>
                        {Object.entries(proficiencyLabels).map(([v, lbl]) => (
                          <option key={v} value={v}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    ) : (
                      sk.min_proficiency && (
                        <span className="rounded bg-emerald-200/70 dark:bg-emerald-900/70 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-200">
                          {proficiencyLabels[sk.min_proficiency]}
                        </span>
                      )
                    )}
                    {editable && (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Xóa ${sk.name}`}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            must_have_skills: prev.must_have_skills.filter(
                              (_, i) => i !== idx,
                            ),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500 font-bold leading-none px-0.5 cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Chưa thêm kỹ năng bắt buộc nào.
              </p>
            )}
          </div>

          <SkillOrGroupsPanel groups={form.skill_or_groups} />

          {/* Nice-to-have skills */}
          <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Kỹ năng ưu tiên / lợi thế (Nice-to-have)
              </span>
              <span className="text-[11px] text-slate-400">
                {form.nice_to_have_skills.length}/100
              </span>
            </div>

            {editable && (
              <TagInputRow
                value={niceSkillDraft}
                onChange={setNiceSkillDraft}
                onAdd={addNiceToHaveSkills}
                disabled={busy}
                placeholder="VD: Redis, Docker, Kubernetes (Enter để thêm)"
              />
            )}

            {form.nice_to_have_skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {form.nice_to_have_skills.map((sk, idx) => (
                  <span
                    key={`${sk.canonical}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
                  >
                    <span>{sk.name}</span>
                    {editable && (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Xóa ${sk.name}`}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            nice_to_have_skills:
                              prev.nice_to_have_skills.filter(
                                (_, i) => i !== idx,
                              ),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500 font-bold leading-none cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Không có kỹ năng ưu tiên.
              </p>
            )}
          </div>

          {/* Experience range (min - max) */}
          <div className="jd-two-fields">
            <label>
              Kinh nghiệm tối thiểu (năm)
              <input
                inputMode="decimal"
                type="number"
                min="0"
                step="0.5"
                value={form.minYears}
                disabled={!editable || busy}
                onChange={(e) => updateField('minYears', e.target.value)}
                onBlur={() => {
                  if (form.minYears.trim() !== '') {
                    const num = Number(form.minYears)
                    if (!Number.isNaN(num) && num >= 0) {
                      updateField(
                        'minYears',
                        roundToHalfYear(num).toString(),
                      )
                    }
                  }
                }}
                placeholder="VD: 2"
              />
            </label>
            <label>
              Kinh nghiệm tối đa (năm)
              <input
                inputMode="decimal"
                type="number"
                min="0"
                step="0.5"
                value={form.maxYears}
                disabled={!editable || busy}
                onChange={(e) => updateField('maxYears', e.target.value)}
                onBlur={() => {
                  if (form.maxYears.trim() !== '') {
                    const num = Number(form.maxYears)
                    if (!Number.isNaN(num) && num >= 0) {
                      updateField(
                        'maxYears',
                        roundToHalfYear(num).toString(),
                      )
                    }
                  }
                }}
                placeholder="VD: 4"
              />
            </label>
          </div>
        </section>

        {/* 02. Lĩnh vực & Trọng tâm kỹ thuật */}
        <section>
          <h3>
            <span>02</span> Lĩnh vực & trọng tâm kỹ thuật{' '}
            <small className="font-normal text-[11px] text-slate-400">
              (Tùy chọn)
            </small>
          </h3>

          <DomainMultiCombobox
            domains={form.domains}
            editable={editable}
            disabled={busy}
            onAdd={(raw) => addStringTags('domains', raw, 20, () => {})}
            onRemove={(idx) =>
              setForm((prev) => ({
                ...prev,
                domains: prev.domains.filter((_, i) => i !== idx),
              }))
            }
          />

          <TechnicalFocusMultiCombobox
            selected={form.technical_focus}
            editable={editable}
            disabled={busy}
            onToggle={toggleTechnicalFocus}
            onClear={() =>
              setForm((prev) => ({ ...prev, technical_focus: [] }))
            }
          />
        </section>

        {/* 03. Học vấn, Ngoại ngữ & Chứng chỉ */}
        <section>
          <h3>
            <span>03</span> Học vấn, ngoại ngữ & chứng chỉ{' '}
            <small className="font-normal text-[11px] text-slate-400">
              (Tùy chọn)
            </small>
          </h3>

          {/* Education */}
          <div className="space-y-3 mb-5 pb-4 border-b border-slate-200/70 dark:border-slate-800">
            <div className="jd-two-fields items-end">
              <label>
                Bằng cấp yêu cầu
                <select
                  value={form.required_degree}
                  disabled={!editable || busy}
                  onChange={(e) =>
                    updateField(
                      'required_degree',
                      e.target.value as RequiredDegree,
                    )
                  }
                >
                  {Object.entries(degreeLabels).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="!flex !flex-row items-center gap-2 pb-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.is_strict_education}
                  disabled={!editable || busy}
                  onChange={(e) =>
                    updateField('is_strict_education', e.target.checked)
                  }
                  style={{ width: '16px', height: '16px' }}
                  className="accent-emerald-600 shrink-0"
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Bắt buộc
                </span>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                Chuyên ngành ưu tiên
              </span>
              {editable && (
                <TagInputRow
                  value={majorDraft}
                  onChange={setMajorDraft}
                  onAdd={() =>
                    addStringTags(
                      'preferred_majors',
                      majorDraft,
                      20,
                      () => setMajorDraft(''),
                    )
                  }
                  disabled={busy}
                  placeholder="VD: Software Engineering, Computer Science..."
                />
              )}
              {form.preferred_majors.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {form.preferred_majors.map((major, idx) => (
                    <span
                      key={`${major}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <span>{major}</span>
                      {editable && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              preferred_majors: prev.preferred_majors.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500 font-bold leading-none cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Languages */}
          <div className="space-y-2.5 mb-5 pb-4 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Yêu cầu ngoại ngữ ({form.languages.length}/10)
              </span>
              {editable && (
                <button
                  type="button"
                  disabled={busy || form.languages.length >= 10}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      languages: [
                        ...prev.languages,
                        {
                          language: 'English',
                          requirement_type: 'preferred_reading',
                          min_level: 'intermediate',
                        },
                      ],
                    }))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-45"
                >
                  + Thêm ngoại ngữ
                </button>
              )}
            </div>

            {form.languages.length > 0 ? (
              <div className="space-y-2">
                {form.languages.map((lang, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1.2fr_1fr_auto] gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={lang.language}
                      maxLength={100}
                      disabled={!editable || busy}
                      placeholder="VD: English, Japanese"
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          languages: prev.languages.map((item, i) =>
                            i === idx
                              ? { ...item, language: e.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                    <select
                      value={lang.requirement_type}
                      disabled={!editable || busy}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          languages: prev.languages.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  requirement_type: e.target
                                    .value as LanguageRequirementType,
                                }
                              : item,
                          ),
                        }))
                      }
                    >
                      {Object.entries(languageRequirementTypeLabels).map(
                        ([val, lbl]) => (
                          <option key={val} value={val}>
                            {lbl}
                          </option>
                        ),
                      )}
                    </select>
                    <select
                      value={lang.min_level || ''}
                      disabled={!editable || busy}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          languages: prev.languages.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  min_level: e.target.value || null,
                                }
                              : item,
                          ),
                        }))
                      }
                    >
                      <option value="">Trình độ: Không bắt buộc</option>
                      {lang.min_level &&
                        !(lang.min_level in languageMinLevelLabels) && (
                          <option value={lang.min_level}>
                            {lang.min_level}
                          </option>
                        )}
                      {Object.entries(languageMinLevelLabels).map(
                        ([val, lbl]) => (
                          <option key={val} value={val}>
                            {lbl}
                          </option>
                        ),
                      )}
                    </select>
                    {editable && (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label="Xóa ngoại ngữ"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            languages: prev.languages.filter(
                              (_, i) => i !== idx,
                            ),
                          }))
                        }
                        className="rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Không có yêu cầu ngoại ngữ.
              </p>
            )}
          </div>

          {/* Certifications */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                Chứng chỉ bắt buộc ({form.cert_required.length}/20)
              </span>
              {editable && (
                <TagInputRow
                  value={certReqDraft}
                  onChange={setCertReqDraft}
                  onAdd={() =>
                    addStringTags(
                      'cert_required',
                      certReqDraft,
                      20,
                      () => setCertReqDraft(''),
                    )
                  }
                  disabled={busy}
                  placeholder="VD: AWS Certified..."
                />
              )}
              {form.cert_required.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {form.cert_required.map((c, idx) => (
                    <span
                      key={`${c}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 text-xs text-amber-800 dark:text-amber-300"
                    >
                      <span>{c}</span>
                      {editable && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              cert_required: prev.cert_required.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          className="text-amber-600 hover:text-rose-500 font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                Chứng chỉ ưu tiên ({form.cert_preferred.length}/20)
              </span>
              {editable && (
                <TagInputRow
                  value={certPrefDraft}
                  onChange={setCertPrefDraft}
                  onAdd={() =>
                    addStringTags(
                      'cert_preferred',
                      certPrefDraft,
                      20,
                      () => setCertPrefDraft(''),
                    )
                  }
                  disabled={busy}
                  placeholder="VD: CKA, PMP..."
                />
              )}
              {form.cert_preferred.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {form.cert_preferred.map((c, idx) => (
                    <span
                      key={`${c}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <span>{c}</span>
                      {editable && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              cert_preferred: prev.cert_preferred.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500 font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 04. Trọng số chấm điểm AI */}
        <section>
          {(() => {
            const totalWeight = sumScoringWeightsPercent(form.scoring_weights)
            const isValidTotal = totalWeight === 100
            const diff = totalWeight - 100
            const barScale = Math.max(totalWeight, 100)

            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="!m-0">
                    <span>04</span> Trọng số chấm điểm AI{' '}
                    <small
                      className={`ml-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        isValidTotal
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                          : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'
                      }`}
                    >
                      Tổng: {totalWeight}%
                    </small>
                  </h3>
                </div>

                {/* Stacked distribution bar */}
                <div
                  className="mb-4 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                  aria-label="Phân bổ trọng số chấm điểm AI"
                >
                  {SCORING_WEIGHT_FIELDS.map(({ key, label }) => {
                    const pct = Math.max(0, form.scoring_weights[key] || 0)
                    if (pct === 0) return null
                    return (
                      <div
                        key={key}
                        title={`${label}: ${pct}%`}
                        style={{
                          width: `${(pct / barScale) * 100}%`,
                          backgroundColor: WEIGHT_BAR_COLORS[key],
                        }}
                        className="h-full transition-all duration-200"
                      />
                    )
                  })}
                </div>

                <div className="space-y-2.5">
                  {SCORING_WEIGHT_FIELDS.map(({ key, label }) => {
                    const val = form.scoring_weights[key] ?? 0
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1 flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: WEIGHT_BAR_COLORS[key] }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 pl-4 sm:pl-0">
                          <input
                            type="range"
                            aria-label={`${label} (thanh trượt)`}
                            min={0}
                            max={100}
                            step={5}
                            value={val}
                            disabled={!editable || busy}
                            onChange={(e) => {
                              const next = Number(e.target.value)
                              setForm((prev) => ({
                                ...prev,
                                scoring_weights: {
                                  ...prev.scoring_weights,
                                  [key]: Number.isFinite(next)
                                    ? Math.min(100, Math.max(0, Math.round(next)))
                                    : 0,
                                },
                              }))
                            }}
                            className="jd-weight-slider cursor-pointer disabled:cursor-not-allowed"
                          />
                          <div className="relative w-[78px] shrink-0">
                            <input
                              id={`hm-weight-${key}`}
                              type="number"
                              aria-label={`${label} (%)`}
                              min={0}
                              max={100}
                              step={1}
                              value={val}
                              disabled={!editable || busy}
                              onChange={(e) => {
                                const raw = e.target.value
                                const parsed = raw === '' ? 0 : Number(raw)
                                setForm((prev) => ({
                                  ...prev,
                                  scoring_weights: {
                                    ...prev.scoring_weights,
                                    [key]: Number.isFinite(parsed)
                                      ? Math.min(100, Math.max(0, Math.round(parsed)))
                                      : 0,
                                  },
                                }))
                              }}
                              className="jd-weight-number"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                              %
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {!isValidTotal && (
                  <p className="mt-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Tổng trọng số phải bằng đúng 100% trước khi lưu (
                    {diff < 0
                      ? `còn thiếu ${Math.abs(diff)}%`
                      : `đang dư ${diff}%`}
                    ).
                  </p>
                )}
              </>
            )
          })()}
        </section>
      </div>
    </div>
  )
}
