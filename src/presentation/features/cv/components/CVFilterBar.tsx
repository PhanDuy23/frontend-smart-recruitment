import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  CV_PROCESSING_STATUSES,
  CV_SORT_FIELDS,
  CV_STATUSES,
  GENDERS,
  type CvProcessingStatus,
  type CvSortField,
  type CvStatus,
  type Gender,
} from '@/domain/models/CV'
import {
  DEFAULT_FILTER_STATE,
  GENDER_LABELS,
  PROCESSING_STATUS_LABELS,
  SORT_FIELD_LABELS,
  STATUS_LABELS,
  countAdvancedFilters,
  type CVFilterFormState,
} from '../cvHelpers'

interface CVFilterBarProps {
  value: CVFilterFormState
  onChange: (next: CVFilterFormState) => void
  onRefresh?: () => void
  isFetching?: boolean
}

// ── Small UI primitives ──────────────────────────────────────────────────────
const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition'

const ChevronDown = () => (
  <svg
    className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M19 9l-7 7-7-7"
    />
  </svg>
)

function Select<T extends string>({
  id,
  value,
  onChange,
  options,
  labels,
  placeholder,
  className = '',
}: {
  id: string
  value: T | ''
  onChange: (v: T | '') => void
  options: readonly T[]
  labels: Record<T, string>
  placeholder?: string
  className?: string
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T | '')}
        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] py-2 pl-3 pr-8 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition cursor-pointer"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {labels[o]}
          </option>
        ))}
      </select>
      <ChevronDown />
    </div>
  )
}

function Field({
  label,
  htmlFor,
  error,
  children,
  className = '',
}: {
  label: string
  htmlFor?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between">
        <label
          htmlFor={htmlFor}
          className="block text-[11px] font-semibold uppercase tracking-wide text-stone-500"
        >
          {label}
        </label>
        {error && (
          <span className="text-[11px] font-semibold text-rose-500 animate-fadeIn">
            {error}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-stone-200/70 bg-stone-50/50 p-4">
      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-800">
        <span className="h-1.5 w-1.5 rounded-full bg-stone-900" />
        {title}
      </h4>
      {children}
    </div>
  )
}

/** Free-text tag input: Enter / comma to add, Backspace to remove last. */
function TagInput({
  id,
  values,
  onChange,
  placeholder,
}: {
  id: string
  values: string[]
  onChange: (v: string[]) => void
  placeholder?: string
}) {
  const [text, setText] = useState('')

  const commit = () => {
    const t = text.trim().replace(/,$/, '')
    if (t && !values.some((v) => v.toLowerCase() === t.toLowerCase())) {
      onChange([...values, t])
    }
    setText('')
  }

  return (
    <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5 shadow-sm focus-within:border-stone-400 focus-within:ring-2 focus-within:ring-stone-900/10 transition">
      {values.map((v) => (
        <span
          key={v}
          className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2 py-0.5 text-[11px] font-semibold text-white"
        >
          {v}
          <button
            type="button"
            aria-label={`Xóa ${v}`}
            onClick={() => onChange(values.filter((x) => x !== v))}
            className="text-stone-300 hover:text-white"
          >
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            commit()
          } else if (e.key === 'Backspace' && !text && values.length) {
            onChange(values.slice(0, -1))
          }
        }}
        onBlur={commit}
        placeholder={values.length ? '' : placeholder}
        className="min-w-[100px] flex-1 bg-transparent px-1 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none"
      />
    </div>
  )
}

// ── Main component ───────────────────────────────────────────────────────────
export default function CVFilterBar({
  value,
  onChange,
  onRefresh,
  isFetching,
}: CVFilterBarProps) {
  const [searchText, setSearchText] = useState(value.search)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)
  const [draft, setDraft] = useState<CVFilterFormState>(value)

  // Sync external resets
  useEffect(() => {
    setSearchText(value.search)
  }, [value.search])

  const handleSearchSubmit = () => {
    onChange({ ...value, search: searchText.trim() })
  }

  useEffect(() => {
    if (isAdvancedOpen) setDraft(value)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdvancedOpen])

  const advancedCount = countAdvancedFilters(value)
  const patch = (p: Partial<CVFilterFormState>) => onChange({ ...value, ...p })
  const patchDraft = (p: Partial<CVFilterFormState>) =>
    setDraft((d) => ({ ...d, ...p }))

  // Validation errors for advanced filter draft
  const errors = useMemo(() => {
    const errs: Record<string, string> = {}

    // Experience validation
    const minYears =
      draft.minTotalYears.trim() !== '' ? Number(draft.minTotalYears) : null
    const maxYears =
      draft.maxTotalYears.trim() !== '' ? Number(draft.maxTotalYears) : null

    if (minYears !== null && minYears < 0) {
      errs.minTotalYears = 'Không được âm'
    }
    if (maxYears !== null && maxYears < 0) {
      errs.maxTotalYears = 'Không được âm'
    }
    if (minYears !== null && maxYears !== null && minYears > maxYears) {
      errs.maxTotalYears = 'Phải ≥ KN tối thiểu'
    }

    // Created date validation
    if (
      draft.createdFrom &&
      draft.createdTo &&
      draft.createdFrom > draft.createdTo
    ) {
      errs.createdTo = 'Phải sau ngày bắt đầu'
    }

    // Updated date validation
    if (
      draft.updatedFrom &&
      draft.updatedTo &&
      draft.updatedFrom > draft.updatedTo
    ) {
      errs.updatedTo = 'Phải sau ngày bắt đầu'
    }

    // Skills validation
    draft.skills.forEach((s, i) => {
      if (s.minYears.trim() !== '' && Number(s.minYears) < 0) {
        errs[`skill_${i}_years`] = 'Không được âm'
      }
      if (s.minYears.trim() !== '' && !s.name.trim()) {
        errs[`skill_${i}_name`] = 'Cần nhập tên kỹ năng'
      }
    })

    return errs
  }, [draft])

  const hasErrors = Object.keys(errors).length > 0

  const applyDraft = () => {
    if (hasErrors) return
    const cleanedDraft = {
      ...draft,
      skills: draft.skills.filter((s) => s.name.trim() !== ''),
      search: value.search,
      status: value.status,
      processingStatus: value.processingStatus,
      sortField: value.sortField,
      sortOrder: value.sortOrder,
    }
    onChange(cleanedDraft)
    setIsAdvancedOpen(false)
  }

  const resetAll = () => {
    setSearchText('')
    setDraft(DEFAULT_FILTER_STATE)
    onChange(DEFAULT_FILTER_STATE)
  }

  // Active filter chips
  const chips = useMemo(() => {
    const c: Array<{
      key: string
      label: string
      clear: Partial<CVFilterFormState>
    }> = []
    if (value.status)
      c.push({
        key: 'status',
        label: `Trạng thái: ${STATUS_LABELS[value.status]}`,
        clear: { status: '' },
      })
    if (value.processingStatus)
      c.push({
        key: 'processing',
        label: `Xử lý AI: ${PROCESSING_STATUS_LABELS[value.processingStatus]}`,
        clear: { processingStatus: '' },
      })
    if (value.title)
      c.push({
        key: 'title',
        label: `Vị trí: ${value.title}`,
        clear: { title: '' },
      })
    if (value.cvLevelName)
      c.push({
        key: 'level',
        label: `Cấp bậc: ${value.cvLevelName}`,
        clear: { cvLevelName: '' },
      })
    if (value.minTotalYears || value.maxTotalYears)
      c.push({
        key: 'years',
        label: `Kinh nghiệm: ${value.minTotalYears || '0'} – ${value.maxTotalYears || '∞'} năm`,
        clear: { minTotalYears: '', maxTotalYears: '' },
      })
    if (value.createdFrom || value.createdTo)
      c.push({
        key: 'created',
        label: `Tạo: ${value.createdFrom || '…'} → ${value.createdTo || '…'}`,
        clear: { createdFrom: '', createdTo: '' },
      })
    if (value.updatedFrom || value.updatedTo)
      c.push({
        key: 'updated',
        label: `Cập nhật: ${value.updatedFrom || '…'} → ${value.updatedTo || '…'}`,
        clear: { updatedFrom: '', updatedTo: '' },
      })
    if (value.address)
      c.push({
        key: 'address',
        label: `Địa chỉ: ${value.address}`,
        clear: { address: '' },
      })
    if (value.gender)
      c.push({
        key: 'gender',
        label: `Giới tính: ${GENDER_LABELS[value.gender]}`,
        clear: { gender: '' },
      })
    value.skills
      .filter((s) => s.name.trim())
      .forEach((s, i) =>
        c.push({
          key: `skill-${i}`,
          label: `Kỹ năng: ${s.name}${s.minYears ? ` ≥ ${s.minYears} năm` : ''}`,
          clear: { skills: value.skills.filter((x) => x !== s) },
        }),
      )
    const listChips = (
      field:
        | 'companies'
        | 'institutions'
        | 'projects'
        | 'certificates'
        | 'languages',
      prefix: string,
    ) =>
      value[field].forEach((v) =>
        c.push({
          key: `${field}-${v}`,
          label: `${prefix}: ${v}`,
          clear: { [field]: value[field].filter((x) => x !== v) },
        }),
      )
    listChips('companies', 'Công ty')
    listChips('institutions', 'Trường')
    listChips('projects', 'Dự án')
    listChips('certificates', 'Chứng chỉ')
    listChips('languages', 'Ngoại ngữ')
    return c
  }, [value])

  return (
    <div className="space-y-3">
      {/* ── Row 1: search + quick filters ── */}
      <div className="flex flex-wrap items-center gap-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSearchSubmit()
          }}
          className="relative min-w-[280px] flex-1 flex items-center"
        >
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 z-10"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            id="cv-search-input"
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo tên, email hoặc số điện thoại ứng viên"
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-10 pr-24 text-xs font-medium text-stone-900 placeholder:text-stone-400 shadow-sm focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10 transition"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchText && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => {
                  setSearchText('')
                  onChange({ ...value, search: '' })
                }}
                className="rounded-lg p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
              >
                <svg
                  className="h-3.5 w-3.5"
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
            )}
            <button
              id="cv-search-submit"
              type="submit"
              className="inline-flex items-center rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-medium text-white shadow-sm hover:bg-stone-800 active:scale-95 transition"
            >
              Tìm kiếm
            </button>
          </div>
        </form>

        <Select<CvStatus>
          id="cv-status-select"
          value={value.status}
          onChange={(v) => patch({ status: v })}
          options={CV_STATUSES}
          labels={STATUS_LABELS}
          placeholder="Tất cả trạng thái"
          className="w-[150px]"
        />

        <Select<CvProcessingStatus>
          id="cv-processing-select"
          value={value.processingStatus}
          onChange={(v) => patch({ processingStatus: v })}
          options={CV_PROCESSING_STATUSES}
          labels={PROCESSING_STATUS_LABELS}
          placeholder="Mọi trạng thái xử lý"
          className="w-[170px]"
        />

        {/* Sort field + order */}
        <div className="flex items-center rounded-xl border border-stone-200 bg-white shadow-sm">
          <div className="relative">
            <select
              id="cv-sort-field-select"
              value={value.sortField}
              onChange={(e) =>
                patch({ sortField: e.target.value as CvSortField })
              }
              className="appearance-none rounded-l-xl bg-transparent py-2 pl-3 pr-8 text-xs font-semibold text-stone-700 focus:outline-none cursor-pointer"
            >
              {CV_SORT_FIELDS.map((f) => (
                <option key={f} value={f}>
                  {SORT_FIELD_LABELS[f]}
                </option>
              ))}
            </select>
            <ChevronDown />
          </div>
          <button
            id="cv-sort-order-toggle"
            type="button"
            onClick={() =>
              patch({ sortOrder: value.sortOrder === 'asc' ? 'desc' : 'asc' })
            }
            title={value.sortOrder === 'asc' ? 'Tăng dần' : 'Giảm dần'}
            className="flex items-center gap-1 border-l border-stone-200 px-2.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition rounded-r-xl"
          >
            <svg
              className={`h-3.5 w-3.5 transition-transform ${value.sortOrder === 'asc' ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 4h13M3 8h9m-9 4h6m4 0l4 4m0 0l4-4m-4 4V4"
              />
            </svg>
            {value.sortOrder === 'asc' ? 'Tăng' : 'Giảm'}
          </button>
        </div>

        <button
          id="cv-advanced-filter-toggle"
          type="button"
          onClick={() => setIsAdvancedOpen((o) => !o)}
          className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-sm transition ${
            isAdvancedOpen || advancedCount
              ? 'border-stone-900 bg-stone-900 text-white hover:bg-stone-800'
              : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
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
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          Bộ lọc nâng cao
          {advancedCount > 0 && (
            <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-stone-900">
              {advancedCount}
            </span>
          )}
        </button>

        <button
          id="cv-refresh-button"
          type="button"
          onClick={onRefresh}
          title="Tải lại danh sách"
          className="rounded-xl border border-stone-200 bg-white p-2 text-stone-500 shadow-sm transition hover:bg-stone-50 hover:text-stone-900"
        >
          <svg
            className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>
      </div>

      {/* ── Advanced panel ── */}
      {isAdvancedOpen && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-200 rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.12)]">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {/* CV */}
            <Section title="Hồ sơ CV">
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Vị trí / Tiêu đề"
                  htmlFor="f-title"
                  className="col-span-2"
                >
                  <input
                    id="f-title"
                    className={inputCls}
                    value={draft.title}
                    onChange={(e) => patchDraft({ title: e.target.value })}
                    placeholder="VD: Backend Developer"
                  />
                </Field>
                <Field label="Cấp bậc" htmlFor="f-level" className="col-span-2">
                  <input
                    id="f-level"
                    className={inputCls}
                    value={draft.cvLevelName}
                    onChange={(e) =>
                      patchDraft({ cvLevelName: e.target.value })
                    }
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
                    onChange={(e) =>
                      patchDraft({ minTotalYears: e.target.value })
                    }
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
                    onChange={(e) =>
                      patchDraft({ maxTotalYears: e.target.value })
                    }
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
                    className={`${inputCls} ${errors.createdTo ? 'border-amber-300' : ''}`}
                    value={draft.createdFrom}
                    onChange={(e) =>
                      patchDraft({ createdFrom: e.target.value })
                    }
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
                    onChange={(e) => patchDraft({ createdTo: e.target.value })}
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
                    className={`${inputCls} ${errors.updatedTo ? 'border-amber-300' : ''}`}
                    value={draft.updatedFrom}
                    onChange={(e) =>
                      patchDraft({ updatedFrom: e.target.value })
                    }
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
                    onChange={(e) => patchDraft({ updatedTo: e.target.value })}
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
                    onChange={(e) => patchDraft({ address: e.target.value })}
                    placeholder="VD: Hà Nội"
                  />
                </Field>
                <Field label="Giới tính" htmlFor="f-gender">
                  <Select<Gender>
                    id="f-gender"
                    value={draft.gender}
                    onChange={(v) => patchDraft({ gender: v })}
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
                  <p className="text-[11px] italic text-stone-400">
                    Chưa có kỹ năng nào. Thêm kỹ năng và số năm kinh nghiệm tối
                    thiểu.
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
                          patchDraft({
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
                          patchDraft({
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
                          patchDraft({
                            skills: draft.skills.filter((_, j) => j !== i),
                          })
                        }
                        className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 transition"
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
                    {(errors[`skill_${i}_name`] ||
                      errors[`skill_${i}_years`]) && (
                      <p className="text-[11px] font-semibold text-rose-500">
                        {errors[`skill_${i}_name`] ||
                          errors[`skill_${i}_years`]}
                      </p>
                    )}
                  </div>
                ))}
                <button
                  id="f-skill-add"
                  type="button"
                  onClick={() =>
                    patchDraft({
                      skills: [...draft.skills, { name: '', minYears: '' }],
                    })
                  }
                  className="w-full rounded-xl border border-dashed border-stone-300 py-2 text-xs font-semibold text-stone-600 hover:border-stone-500 hover:bg-white hover:text-stone-900 transition"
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
                    onChange={(v) => patchDraft({ companies: v })}
                    placeholder="Nhập tên công ty rồi Enter"
                  />
                </Field>
                <Field label="Trường / Cơ sở đào tạo" htmlFor="f-institutions">
                  <TagInput
                    id="f-institutions"
                    values={draft.institutions}
                    onChange={(v) => patchDraft({ institutions: v })}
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
                    onChange={(v) => patchDraft({ projects: v })}
                    placeholder="Tên dự án rồi Enter"
                  />
                </Field>
                <Field label="Chứng chỉ" htmlFor="f-certificates">
                  <TagInput
                    id="f-certificates"
                    values={draft.certificates}
                    onChange={(v) => patchDraft({ certificates: v })}
                    placeholder="VD: AWS, IELTS…"
                  />
                </Field>
                <Field label="Ngoại ngữ" htmlFor="f-languages">
                  <TagInput
                    id="f-languages"
                    values={draft.languages}
                    onChange={(v) => patchDraft({ languages: v })}
                    placeholder="VD: English, Japanese…"
                  />
                </Field>
              </div>
            </Section>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
            <p className="text-[11px] text-stone-400">
              Các trường văn bản tìm kiếm gần đúng (không phân biệt hoa thường).
              Nhiều giá trị trong cùng một nhóm được kết hợp theo “HOẶC”.
            </p>
            <div className="flex items-center gap-2">
              <button
                id="f-reset"
                type="button"
                onClick={() => setDraft({ ...DEFAULT_FILTER_STATE })}
                className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 transition"
              >
                Làm trống
              </button>
              <button
                id="f-cancel"
                type="button"
                onClick={() => setIsAdvancedOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-stone-500 hover:text-stone-900 transition"
              >
                Hủy
              </button>
              <button
                id="f-apply"
                type="button"
                disabled={hasErrors}
                onClick={applyDraft}
                className="rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40 transition"
              >
                Áp dụng bộ lọc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Active chips ── */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <span
              key={c.key}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white py-1 pl-3 pr-1.5 text-[11px] font-semibold text-stone-700 shadow-sm"
            >
              {c.label}
              <button
                type="button"
                aria-label={`Bỏ lọc ${c.label}`}
                onClick={() => patch(c.clear)}
                className="flex h-4 w-4 items-center justify-center rounded-full text-stone-400 hover:bg-stone-200 hover:text-stone-800"
              >
                ×
              </button>
            </span>
          ))}
          <button
            id="cv-clear-all-filters"
            type="button"
            onClick={resetAll}
            className="ml-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline"
          >
            Xóa tất cả
          </button>
        </div>
      )}
    </div>
  )
}
