import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  CV_SORT_FIELDS,
  GENDERS,
  type CvSortField,
  type CvStatus,
  type Gender,
  type JdCvMatchAggregate,
} from '@/domain/models/CV'
import {
  DEFAULT_FILTER_STATE,
  FILTERABLE_CV_STATUSES,
  GENDER_LABELS,
  JD_MATCH_AGGREGATE_LABELS,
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
  'w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition dark:[color-scheme:dark]'

const ChevronDown = () => (
  <svg
    className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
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
  defaultValue = '',
  ariaLabel,
  className = '',
}: {
  id: string
  value: T | ''
  onChange: (v: T | '') => void
  options: readonly T[]
  labels: Record<T, string>
  placeholder?: string
  defaultValue?: T | ''
  ariaLabel?: string
  className?: string
}) {
  const isActive = Boolean(value) && value !== defaultValue
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value as T | '')}
        className={`w-full appearance-none rounded-xl border py-2 pl-3 pr-8 text-xs font-semibold shadow-xs transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-600/15 dark:[color-scheme:dark] ${
          isActive
            ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-[#0E1D2D] text-emerald-900 dark:text-emerald-200'
            : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-[#2E3C54] focus:border-emerald-600 dark:focus:border-emerald-500'
        }`}
      >
        {placeholder !== undefined && (
          <option
            value=""
            className="bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200"
          >
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option
            key={o}
            value={o}
            className="bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200"
          >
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
          className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
        >
          {label}
        </label>
        {error && (
          <span className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 animate-fadeIn">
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
    <div className="space-y-3 rounded-2xl border border-slate-200/70 dark:border-[#1E2638] bg-slate-50/60 dark:bg-[#0E1522] p-4">
      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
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
    const raw = text.trim()
    if (!raw) {
      setText('')
      return
    }
    const parts = raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const next = [...values]
    for (const p of parts) {
      if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) {
        next.push(p)
      }
    }
    onChange(next)
    setText('')
  }

  return (
    <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2 py-1.5 shadow-xs focus-within:border-emerald-600 dark:focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-600/15 transition">
      {values.map((v) => (
        <span
          key={v}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 dark:bg-[#1E293B] border border-slate-700 dark:border-[#2E3C54] px-2 py-0.5 text-[11px] font-semibold text-white dark:text-slate-200"
        >
          {v}
          <button
            type="button"
            aria-label={`Xóa ${v}`}
            onClick={() => onChange(values.filter((x) => x !== v))}
            className="text-slate-300 dark:text-slate-400 hover:text-white cursor-pointer"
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
        className="min-w-[100px] flex-1 bg-transparent px-1 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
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
      jdCvMatchAggregate: value.jdCvMatchAggregate,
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
    if (value.search)
      c.push({
        key: 'search',
        label: `Tìm kiếm: "${value.search}"`,
        clear: { search: '' },
      })
    if (value.status && value.status !== DEFAULT_FILTER_STATE.status)
      c.push({
        key: 'status',
        label: `Trạng thái: ${STATUS_LABELS[value.status]}`,
        clear: { status: DEFAULT_FILTER_STATE.status },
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
      <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSearchSubmit()
          }}
          className="relative min-w-[190px] max-w-[280px] flex-1 flex items-center shrink-0"
        >
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500 z-10"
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
            aria-label="Tìm kiếm hồ sơ CV theo tên, email hoặc số điện thoại"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm tên, email, SĐT..."
            className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] py-2 pl-8.5 pr-20 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition"
          />
          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchText && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => {
                  setSearchText('')
                  onChange({ ...value, search: '' })
                }}
                className="rounded-lg p-1 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2333] transition cursor-pointer"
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
              className="inline-flex items-center rounded-lg bg-slate-900 dark:bg-[#1C2638] px-2 py-1 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-[#253248] border border-transparent dark:border-[#2E3C54] shadow-xs active:scale-95 transition cursor-pointer"
            >
              Tìm kiếm
            </button>
          </div>
        </form>

        <Select<CvStatus>
          id="cv-status-select"
          ariaLabel="Lọc theo trạng thái hồ sơ"
          value={value.status}
          defaultValue={DEFAULT_FILTER_STATE.status}
          onChange={(v) => patch({ status: v })}
          options={FILTERABLE_CV_STATUSES}
          labels={STATUS_LABELS}
          className="min-w-[165px] shrink-0"
        />

        {/* Sort field + aggregate type (for AI Matching) + order */}
        <div className="flex items-center rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] shadow-xs shrink-0">
          <div className="relative min-w-[205px]">
            <select
              id="cv-sort-field-select"
              aria-label="Sắp xếp theo trường"
              value={value.sortField}
              onChange={(e) =>
                patch({ sortField: e.target.value as CvSortField })
              }
              className="w-full appearance-none rounded-l-xl bg-transparent py-2 pl-3 pr-7 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {CV_SORT_FIELDS.map((f) => (
                <option
                  key={f}
                  value={f}
                  className="bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200"
                >
                  {SORT_FIELD_LABELS[f]}
                </option>
              ))}
            </select>
            <ChevronDown />
          </div>
          {value.sortField === 'jd_cv_similarity' && (
            <div className="relative min-w-[115px] border-l border-slate-200 dark:border-[#222E42]">
              <select
                id="cv-sort-aggregate-select"
                aria-label="Cách tính điểm độ khớp JD"
                title="Cách gộp điểm tương đồng giữa các cặp vector JD và CV"
                value={value.jdCvMatchAggregate}
                onChange={(e) =>
                  patch({
                    jdCvMatchAggregate: e.target.value as JdCvMatchAggregate,
                  })
                }
                className="w-full appearance-none bg-transparent py-2 pl-2.5 pr-7 text-xs font-semibold text-emerald-700 dark:text-emerald-300 focus:outline-none cursor-pointer"
              >
                {(['mean', 'sum'] as const).map((agg) => (
                  <option
                    key={agg}
                    value={agg}
                    className="bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200"
                  >
                    {JD_MATCH_AGGREGATE_LABELS[agg]}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
          )}
          <button
            id="cv-sort-order-toggle"
            type="button"
            onClick={() =>
              patch({ sortOrder: value.sortOrder === 'asc' ? 'desc' : 'asc' })
            }
            title={value.sortOrder === 'asc' ? 'Tăng dần' : 'Giảm dần'}
            className="flex items-center gap-1 border-l border-slate-200 dark:border-[#222E42] px-2 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white transition rounded-r-xl cursor-pointer"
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
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xs transition cursor-pointer shrink-0 ${
            isAdvancedOpen || advancedCount
              ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-700'
              : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2333]'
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
            <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-900">
              {advancedCount}
            </span>
          )}
        </button>

        <button
          id="cv-refresh-button"
          type="button"
          onClick={onRefresh}
          title="Tải lại danh sách"
          className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-2 text-slate-500 dark:text-slate-400 shadow-xs transition hover:bg-slate-50 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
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
        <div className="animate-in fade-in slide-in-from-top-2 duration-200 rounded-3xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xl">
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
                    className={`${inputCls} ${errors.createdFrom || errors.createdTo ? 'border-amber-300' : ''}`}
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
                    className={`${inputCls} ${errors.updatedFrom || errors.updatedTo ? 'border-amber-300' : ''}`}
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
                    {(errors[`skill_${i}_name`] ||
                      errors[`skill_${i}_years`]) && (
                      <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400">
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

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-[#1E2638] pt-4">
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Tìm gần đúng (không phân biệt hoa thường); nhiều giá trị cùng nhóm kết hợp theo “HOẶC”.
            </p>
            <div className="flex items-center gap-2">
              <button
                id="f-reset"
                type="button"
                onClick={() => setDraft({ ...DEFAULT_FILTER_STATE })}
                className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] transition cursor-pointer"
              >
                Làm trống
              </button>
              <button
                id="f-cancel"
                type="button"
                onClick={() => setIsAdvancedOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                id="f-apply"
                type="button"
                disabled={hasErrors}
                onClick={applyDraft}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-40 transition cursor-pointer"
              >
                Áp dụng bộ lọc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Active chips ── */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => patch(c.clear)}
              title={`Bỏ lọc: ${c.label}`}
              className="group inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-[#0E202A] py-1 pl-3 pr-2 text-[11px] font-medium text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-[#132A38] hover:border-emerald-300 dark:hover:border-emerald-700 transition cursor-pointer shadow-xs"
            >
              <span>{c.label}</span>
              <span
                aria-hidden="true"
                className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-200/60 dark:group-hover:bg-emerald-800/60 group-hover:text-emerald-950 dark:group-hover:text-white transition font-bold"
              >
                ×
              </span>
            </button>
          ))}
          <button
            id="cv-clear-all-filters"
            type="button"
            onClick={resetAll}
            className="ml-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline cursor-pointer"
          >
            Xóa tất cả
          </button>
        </div>
      )}
    </div>
  )
}
