import { useEffect, useMemo, useState } from 'react'
import {
  CV_SORT_FIELDS,
  type CvSortField,
  type JdCvMatchAggregate,
} from '@/domain/models/CV'
import {
  DEFAULT_FILTER_STATE,
  SESSION_CV_DEFAULT_FILTER_STATE,
  FILTERABLE_CV_STATUSES,
  GENDER_LABELS,
  JD_MATCH_AGGREGATE_LABELS,
  SORT_FIELD_LABELS,
  STATUS_LABELS,
  countAdvancedFilters,
  type CVFilterFormState,
} from '../cvHelpers'
import {
  ChevronDown,
  MenuSelect,
  StatusMultiSelect,
} from './filter/CvFilterPrimitives'
import { CvAdvancedFilterPanel } from './filter/CvAdvancedFilterPanel'

interface CVFilterBarProps {
  value: CVFilterFormState
  onChange: (next: CVFilterFormState) => void
  onRefresh?: () => void
  isFetching?: boolean
  /** Thu gọn cho màn danh sách CV trong một phiên tuyển dụng */
  variant?: 'default' | 'session'
  listTotal?: number
  sessionPendingCount?: number
  sessionTotalCvCount?: number
  /** Banner already surfaces pending count on session detail — avoid duplicate pill */
  showSessionPendingPill?: boolean
}

// ── Main component ───────────────────────────────────────────────────────────
const SESSION_STATUS_PRESETS: Array<{
  id: string
  label: string
  statuses: CVFilterFormState['statuses']
}> = [
  {
    id: 'pending',
    label: 'Đang xử lý',
    statuses: ['ACTIVE'],
  },
  {
    id: 'cv-passed',
    label: 'Đạt vòng CV',
    statuses: ['CV_PASSED'],
  },
  {
    id: 'all',
    label: 'Mọi trạng thái',
    statuses: [...FILTERABLE_CV_STATUSES],
  },
]

export default function CVFilterBar({
  value,
  onChange,
  onRefresh,
  isFetching,
  variant = 'default',
  listTotal,
  sessionPendingCount,
  sessionTotalCvCount,
  showSessionPendingPill = false,
}: CVFilterBarProps) {
  const [searchText, setSearchText] = useState(value.search)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)
  const [draft, setDraft] = useState<CVFilterFormState>(value)

  const filterBaseline =
    variant === 'session' ? SESSION_CV_DEFAULT_FILTER_STATE : DEFAULT_FILTER_STATE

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
      statuses: value.statuses,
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
    setDraft(filterBaseline)
    onChange(filterBaseline)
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
    const statusesChanged =
      value.statuses.length !== DEFAULT_FILTER_STATE.statuses.length ||
      value.statuses.some((s) => !DEFAULT_FILTER_STATE.statuses.includes(s))
    if (statusesChanged) {
      c.push({
        key: 'statuses',
        label:
          value.statuses.length === 0
            ? 'Trạng thái: Tất cả'
            : `Trạng thái: ${value.statuses.map((s) => STATUS_LABELS[s]).join(', ')}`,
        clear: { statuses: [...DEFAULT_FILTER_STATE.statuses] },
      })
    }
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

  const isSessionVariant = variant === 'session'
  const activePresetId = useMemo(() => {
    const current = [...value.statuses].sort().join(',')
    const match = SESSION_STATUS_PRESETS.find(
      (p) => [...p.statuses].sort().join(',') === current,
    )
    return match?.id ?? null
  }, [value.statuses])

  return (
    <div
      className={
        isSessionVariant
          ? 'rs-session-cv-filter space-y-3'
          : 'space-y-3'
      }
    >
      {isSessionVariant && (
        <div className="rs-session-cv-filter-summary">
          <div className="rs-session-cv-filter-summary-main">
            <span className="rs-session-cv-filter-summary-count">
              <strong>{listTotal ?? '—'}</strong> kết quả
              {typeof listTotal === 'number' &&
              typeof sessionTotalCvCount === 'number' &&
              listTotal !== sessionTotalCvCount
                ? ` / ${sessionTotalCvCount} trong phiên`
                : null}
            </span>
            {showSessionPendingPill &&
            typeof sessionPendingCount === 'number' &&
            sessionPendingCount > 0 ? (
              <span className="rs-session-cv-filter-pending-pill">
                {sessionPendingCount} chờ quyết định
              </span>
            ) : null}
          </div>
          <div className="rs-session-cv-filter-presets" role="group" aria-label="Lọc nhanh">
            {SESSION_STATUS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`rs-session-cv-filter-preset ${activePresetId === preset.id ? 'is-active' : ''}`}
                onClick={() => patch({ statuses: [...preset.statuses] })}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Row 1: search + quick filters ── */}
      <div className="flex flex-wrap items-center gap-2 max-w-full">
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
              className={
                isSessionVariant
                  ? 'rs-btn rs-btn-primary rs-btn-compact'
                  : 'inline-flex items-center rounded-lg bg-slate-900 dark:bg-[#1C2638] px-2 py-1 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-[#253248] border border-transparent dark:border-[#2E3C54] shadow-xs active:scale-95 transition cursor-pointer'
              }
            >
              Tìm kiếm
            </button>
          </div>
        </form>

        {!isSessionVariant ? (
          <StatusMultiSelect
            id="cv-status-select"
            ariaLabel="Lọc theo trạng thái hồ sơ"
            values={value.statuses}
            defaultValues={DEFAULT_FILTER_STATE.statuses}
            options={FILTERABLE_CV_STATUSES}
            labels={STATUS_LABELS}
            onChange={(next) => patch({ statuses: next })}
            className="min-w-[185px] shrink-0"
          />
        ) : null}

        {/* Sort field + aggregate type (for AI Matching) + order */}
        <div
          className={
            isSessionVariant
              ? 'rs-session-filter-sort flex items-center shrink-0'
              : 'flex items-center rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] shadow-xs shrink-0'
          }
        >
          {isSessionVariant ? (
            <div className="rs-session-filter-sort-part rs-session-filter-sort-part--field">
              <MenuSelect
                id="cv-sort-field-select"
                ariaLabel="Sắp xếp theo trường"
                value={value.sortField}
                options={CV_SORT_FIELDS}
                labels={SORT_FIELD_LABELS}
                onChange={(f) => patch({ sortField: f as CvSortField })}
                className="rs-session-filter-menu-select"
                triggerClassName="rs-session-filter-menu-trigger"
              />
            </div>
          ) : (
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
          )}
          {value.sortField === 'jd_cv_similarity' &&
            (isSessionVariant ? (
              <div className="rs-session-filter-sort-part rs-session-filter-sort-part--aggregate">
                <MenuSelect
                  id="cv-sort-aggregate-select"
                  ariaLabel="Cách tính điểm độ khớp JD"
                  value={value.jdCvMatchAggregate}
                  options={['mean', 'sum'] as const}
                  labels={JD_MATCH_AGGREGATE_LABELS}
                  onChange={(agg) =>
                    patch({ jdCvMatchAggregate: agg as JdCvMatchAggregate })
                  }
                  className="rs-session-filter-menu-select"
                  triggerClassName="rs-session-filter-menu-trigger rs-session-filter-menu-trigger--accent"
                />
              </div>
            ) : (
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
            ))}
          <button
            id="cv-sort-order-toggle"
            type="button"
            onClick={() =>
              patch({ sortOrder: value.sortOrder === 'asc' ? 'desc' : 'asc' })
            }
            title={value.sortOrder === 'asc' ? 'Tăng dần' : 'Giảm dần'}
            className={
              isSessionVariant
                ? 'rs-session-filter-sort-order'
                : 'flex items-center gap-1 border-l border-slate-200 dark:border-[#222E42] px-2 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white transition rounded-r-xl cursor-pointer'
            }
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
          title="Bộ lọc nâng cao"
          aria-label="Bộ lọc nâng cao"
          className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold shadow-xs transition cursor-pointer shrink-0 ${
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
          {advancedCount > 0 && (
            <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-900">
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
        <CvAdvancedFilterPanel
          draft={draft}
          errors={errors}
          hasErrors={hasErrors}
          onPatchDraft={patchDraft}
          onClose={() => setIsAdvancedOpen(false)}
          onApply={applyDraft}
        />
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
