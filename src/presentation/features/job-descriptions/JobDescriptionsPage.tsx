// Trang quản lý danh sách JD dùng chung cho Hiring Manager và HR Manager.
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { hmJdApi, hmJdError } from '@/infrastructure/services/hmJdApi'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import type { JD, AnyJdStatus, JdSessionSummary } from '@/domain/models/JD'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { getRolePermissions } from '@/shared/permissions'
import { normalizeNullableText } from '@/shared/helpers'
import { getJdLevelBadgeClass, jdLabels, jdValueLabels } from './constants'
import { HmJdDialog } from './components/HmJdEditorModal'
import { HrManagerJdDialog } from './components/HrManagerJdEditorModal'
import {
  EMPTY_JD_FILTER,
  JdFilterDrawer,
  countJdFilters,
  type JdFilterState,
} from './components/JdFilterDrawer'
import './jd.css'
import './jd-manager.css'

const PAGE_SIZE = 20

const JD_STATUS_BADGE_STYLES: Record<string, { pill: string; dot: string }> = {
  COMPLETED: {
    pill: 'bg-sky-50/90 border-sky-200/80 text-sky-700 dark:bg-sky-950/40 dark:border-sky-800/60 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  APPROVED: {
    pill: 'bg-emerald-50/90 border-emerald-200/80 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  DRAFT: {
    pill: 'bg-slate-100/90 border-slate-200/90 text-slate-600 dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-300',
    dot: 'bg-slate-400',
  },
  PENDING_COMPLETION: {
    pill: 'bg-amber-50/90 border-amber-200/80 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  REQUESTED_CHANGES: {
    pill: 'bg-orange-50/90 border-orange-200/80 text-orange-700 dark:bg-orange-950/40 dark:border-orange-800/60 dark:text-orange-300',
    dot: 'bg-orange-500',
  },
  REJECTED: {
    pill: 'bg-rose-50/90 border-rose-200/80 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800/60 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
}

const DEFAULT_STATUS_BADGE_STYLE = {
  pill: 'bg-slate-100/90 border-slate-200/90 text-slate-600 dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-300',
  dot: 'bg-slate-400',
}

function formatCompactDateTime(iso?: string | null): {
  date: string
  time: string
} {
  if (!iso) return { date: '—', time: '' }
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return { date: '—', time: '' }
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).formatToParts(parsed)
  const day = dateParts.find((p) => p.type === 'day')?.value ?? ''
  const month = dateParts.find((p) => p.type === 'month')?.value ?? ''
  const year = dateParts.find((p) => p.type === 'year')?.value ?? ''

  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed)

  return {
    date: `${day}/${month}/${year}`,
    time,
  }
}

const HM_STATUS_OPTIONS: AnyJdStatus[] = [
  'DRAFT',
  'PENDING_COMPLETION',
  'COMPLETED',
  'APPROVED',
  'REQUESTED_CHANGES',
  'REJECTED',
]

const HRM_STATUS_OPTIONS: AnyJdStatus[] = [
  'PENDING_COMPLETION',
  'COMPLETED',
  'APPROVED',
  'REQUESTED_CHANGES',
  'REJECTED',
]

export default function JobDescriptionsPage() {
  const { user } = useAuth()
  const perms = getRolePermissions(user?.role)

  const isHrManager = perms.isHrManager
  const isHiringManager = perms.isHiringManager

  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<JdFilterState>(() => ({
    ...EMPTY_JD_FILTER,
    statuses: isHrManager ? ['PENDING_COMPLETION'] : [],
  }))
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState<JdFilterState>(filters)
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<string>('updated_at')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  // Active modal state
  const [hmDialog, setHmDialog] = useState<{ id?: string } | null>(null)
  const [hrmSelectedId, setHrmSelectedId] = useState<string | null>(null)

  const activeFilterCount = useMemo(() => countJdFilters(filters), [filters])
  const needsClientFilter =
    filters.levels.length > 0 ||
    filters.employmentTypes.length > 0 ||
    filters.workModes.length > 0 ||
    filters.statuses.length > 1
  const singleServerStatus =
    filters.statuses.length === 1 ? filters.statuses[0] : undefined

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const list = useQuery({
    queryKey: [
      isHrManager ? 'hrm-jds' : 'hm-jds',
      needsClientFilter ? 'all' : page,
      singleServerStatus ?? 'all',
      search,
      isHrManager,
      needsClientFilter,
    ],
    queryFn: async ({ signal }) => {
      const fetcher = isHrManager ? hrManagerJdApi.list : hmJdApi.list
      if (!needsClientFilter) {
        return fetcher(
          {
            page,
            page_size: PAGE_SIZE,
            search,
            status: singleServerStatus,
          },
          signal,
        )
      }
      const first = await fetcher(
        {
          page: 1,
          page_size: 100,
          search,
          status: singleServerStatus,
        },
        signal,
      )
      const allItems = [...(first.items || [])]
      const totalPages = Math.min(Math.ceil((first.total || 0) / 100), 10)
      for (let p = 2; p <= totalPages; p += 1) {
        const next = await fetcher(
          {
            page: p,
            page_size: 100,
            search,
            status: singleServerStatus,
          },
          signal,
        )
        if (next.items?.length) {
          allItems.push(...next.items)
        }
      }
      return { ...first, items: allItems }
    },
    enabled: perms.canViewJds && (isHrManager || isHiringManager),
    retry: false,
  })

  const filteredItems = useMemo(() => {
    const items = list.data?.items || []
    if (!needsClientFilter) return items

    const levelSet = new Set(
      filters.levels.map((lvl) => lvl.trim().toLowerCase()),
    )
    const empSet = new Set(filters.employmentTypes)
    const modeSet = new Set(filters.workModes)
    const statusSet = new Set(filters.statuses)

    return items.filter((jd) => {
      if (levelSet.size > 0) {
        const jdLevel = (jd.level || '').trim().toLowerCase()
        if (!levelSet.has(jdLevel)) return false
      }
      if (empSet.size > 0) {
        const empType = jd.workplace?.employment_type ?? jd.employment_type
        if (!empType || !empSet.has(empType)) return false
      }
      if (modeSet.size > 0) {
        const workMode = jd.workplace?.work_mode ?? jd.work_mode
        if (!workMode || !modeSet.has(workMode)) return false
      }
      if (statusSet.size > 0 && !statusSet.has(jd.status)) {
        return false
      }
      return true
    })
  }, [list.data?.items, needsClientFilter, filters])

  const sortedItems = useMemo(() => {
    const items = [...filteredItems]
    if (!sortField) return items

    return items.sort((a, b) => {
      const valA =
        sortField === 'work_location'
          ? (a.workplace?.work_location ?? a.work_location ?? '')
          : ((a[sortField as keyof JD] ?? '') as string | number)
      const valB =
        sortField === 'work_location'
          ? (b.workplace?.work_location ?? b.work_location ?? '')
          : ((b[sortField as keyof JD] ?? '') as string | number)

      if (sortField === 'updated_at' || sortField === 'created_at') {
        const timeA = valA ? new Date(valA as string).getTime() : 0
        const timeB = valB ? new Date(valB as string).getTime() : 0
        return sortDirection === 'asc' ? timeA - timeB : timeB - timeA
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDirection === 'asc' ? valA - valB : valB - valA
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [filteredItems, sortField, sortDirection])

  const totalItems = needsClientFilter
    ? sortedItems.length
    : (list.data?.total ?? sortedItems.length)

  const pagedItems = useMemo(
    () =>
      needsClientFilter
        ? sortedItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
        : sortedItems,
    [needsClientFilter, sortedItems, page],
  )

  // Batch-load recruitment session summaries for HR Manager (no N+1)
  const visibleJdIds = useMemo(
    () => pagedItems.map((item) => item.id).filter(Boolean),
    [pagedItems],
  )

  const sessionSummaries = useQuery({
    queryKey: ['hrm-jd-session-summaries', visibleJdIds],
    queryFn: ({ signal }) =>
      hrManagerJdApi.sessionSummaries(visibleJdIds, signal),
    enabled: isHrManager && visibleJdIds.length > 0,
    retry: false,
  })

  const summaryByJdId = useMemo(() => {
    const map = new Map<string, JdSessionSummary>()
    for (const s of sessionSummaries.data || []) {
      map.set(s.jd_id, s)
    }
    return map
  }, [sessionSummaries.data])

  const updateFilters = (next: JdFilterState) => {
    setFilters(next)
    setPage(1)
  }

  const openFilterDrawer = () => {
    setDraftFilters(filters)
    setIsFilterOpen(true)
  }

  const applyDraftFilters = () => {
    setFilters(draftFilters)
    setPage(1)
    setIsFilterOpen(false)
  }

  const resetAllFilters = () => {
    setDraftSearch('')
    setSearch('')
    setFilters(EMPTY_JD_FILTER)
    setPage(1)
  }

  const filterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = []
    for (const lvl of filters.levels) {
      chips.push({
        key: `level-${lvl}`,
        label: `Cấp bậc: ${lvl}`,
        onRemove: () =>
          updateFilters({
            ...filters,
            levels: filters.levels.filter((x) => x !== lvl),
          }),
      })
    }
    for (const emp of filters.employmentTypes) {
      chips.push({
        key: `emp-${emp}`,
        label: `Loại hình: ${jdValueLabels[emp] || emp}`,
        onRemove: () =>
          updateFilters({
            ...filters,
            employmentTypes: filters.employmentTypes.filter((x) => x !== emp),
          }),
      })
    }
    for (const mode of filters.workModes) {
      chips.push({
        key: `mode-${mode}`,
        label: `Hình thức: ${jdValueLabels[mode] || mode}`,
        onRemove: () =>
          updateFilters({
            ...filters,
            workModes: filters.workModes.filter((x) => x !== mode),
          }),
      })
    }
    for (const st of filters.statuses) {
      chips.push({
        key: `status-${st}`,
        label: `Trạng thái: ${jdLabels[st] || st}`,
        onRemove: () =>
          updateFilters({
            ...filters,
            statuses: filters.statuses.filter((x) => x !== st),
          }),
      })
    }
    return chips
  }, [filters])

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(draftSearch.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [draftSearch])

  useEffect(() => {
    if (list.data && !pagedItems.length && page > 1) {
      setPage((p) => p - 1)
    }
  }, [list.data, pagedItems.length, page])

  if (!perms.canViewJds) {
    return (
      <main className="ws-page">
        <div className="ws-page-heading">
          <div>
            <p className="ws-eyebrow">MÔ TẢ CÔNG VIỆC</p>
            <h1>Yêu cầu tuyển dụng</h1>
          </div>
        </div>
        <div className="ws-panel ws-empty" role="alert">
          Chức năng này dành cho Hiring Manager hoặc HR Manager.
        </div>
      </main>
    )
  }

  const statusOptions = isHrManager ? HRM_STATUS_OPTIONS : HM_STATUS_OPTIONS
  const hasFiltersOrSearch = Boolean(search || activeFilterCount > 0)

  const openJd = (jdId: string) => {
    if (isHrManager) {
      setHrmSelectedId(jdId)
    } else if (isHiringManager) {
      setHmDialog({ id: jdId })
    }
  }

  return (
    <main className="ws-page hm-jd-page">
      <section className="ws-panel jd-list">
        {/* Unified Toolbar */}
        <div className="ws-table-toolbar hrm-toolbar">
          <label className="ws-search">
            <svg
              className="hrm-search-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              aria-label="Tìm JD"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm vị trí hoặc mô tả JD..."
            />
          </label>

          <div className="hrm-toolbar-right">
            <button
              id="jd-advanced-filter-toggle"
              type="button"
              onClick={openFilterDrawer}
              title="Bộ lọc nâng cao"
              aria-label="Bộ lọc nâng cao"
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold shadow-xs transition cursor-pointer shrink-0 ${
                isFilterOpen || activeFilterCount > 0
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
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-900">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <span className="hrm-count-badge">
              <strong>{list.data ? totalItems : '—'}</strong> JD
            </span>

            <button
              type="button"
              className="hrm-refresh-btn"
              disabled={list.isFetching}
              onClick={() => {
                void list.refetch()
                if (isHrManager) void sessionSummaries.refetch()
              }}
            >
              <svg
                className={list.isFetching ? 'hrm-spin' : undefined}
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              Làm mới
            </button>

            {perms.canCreateJd && (
              <button
                type="button"
                className="ws-button"
                onClick={() => setHmDialog({})}
              >
                ＋ Tạo yêu cầu tuyển dụng
              </button>
            )}
          </div>
        </div>

        {/* Active filter chips */}
        {filterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-6 pb-3 pt-0.5">
            {filterChips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={c.onRemove}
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
              id="jd-clear-all-filters"
              type="button"
              onClick={() => updateFilters(EMPTY_JD_FILTER)}
              className="ml-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline cursor-pointer"
            >
              Xóa tất cả
            </button>
          </div>
        )}

        {/* Table Content */}
        {list.isLoading ? (
          <div className="jd-skeleton" aria-label="Đang tải danh sách JD">
            {[1, 2, 3].map((n) => (
              <div key={n} />
            ))}
          </div>
        ) : list.error ? (
          <div className="ws-empty" role="alert">
            <h2>Không tải được danh sách JD</h2>
            <p>{hmJdError(list.error)}</p>
            <button
              type="button"
              className="ws-button secondary"
              onClick={() => void list.refetch()}
            >
              Thử lại
            </button>
          </div>
        ) : !pagedItems.length ? (
          <div className="ws-empty jd-empty">
            <span>▤</span>
            <h2>
              {hasFiltersOrSearch
                ? 'Không tìm thấy JD phù hợp'
                : 'Chưa có JD nào'}
            </h2>
            <p>
              {hasFiltersOrSearch
                ? 'Thử đổi từ khóa hoặc bộ lọc.'
                : perms.canCreateJd
                  ? 'Tạo bản nháp JD để gửi HR Manager duyệt.'
                  : 'Chưa có JD từ Hiring Manager.'}
            </p>
            {(hasFiltersOrSearch || perms.canCreateJd) && (
              <button
                type="button"
                className="ws-button secondary"
                onClick={() => {
                  if (hasFiltersOrSearch) {
                    resetAllFilters()
                  } else if (perms.canCreateJd) {
                    setHmDialog({})
                  }
                }}
              >
                {hasFiltersOrSearch ? 'Xóa bộ lọc' : '＋ Tạo bản nháp'}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="ws-table-scroll">
              <table className="ws-table jd-table hrm-table jd-clean-table">
                <thead>
                  <tr>
                    <SortableTh
                      field="role"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Vị trí tuyển dụng
                    </SortableTh>
                    <SortableTh
                      field="level"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Cấp bậc
                    </SortableTh>
                    <SortableTh
                      field="work_location"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Hình thức &amp; Địa điểm
                    </SortableTh>
                    <SortableTh
                      field="status"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Trạng thái
                    </SortableTh>
                    <SortableTh
                      field="updated_at"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      align="right"
                    >
                      Cập nhật
                    </SortableTh>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((jd) => {
                    const statusLabel = jdLabels[jd.status] || jd.status
                    const statusStyle =
                      JD_STATUS_BADGE_STYLES[jd.status] ||
                      DEFAULT_STATUS_BADGE_STYLE
                    const empType =
                      jd.workplace?.employment_type ?? jd.employment_type
                    const workMode = jd.workplace?.work_mode ?? jd.work_mode
                    const workLocation = normalizeNullableText(
                      jd.workplace?.work_location ?? jd.work_location,
                    )
                    const empLabel = empType
                      ? jdValueLabels[empType] || empType
                      : null
                    const modeLabel = workMode
                      ? jdValueLabels[workMode] || workMode
                      : null
                    const sessionSum = isHrManager
                      ? summaryByJdId.get(jd.id)
                      : undefined
                    const updatedDt = formatCompactDateTime(jd.updated_at)

                    return (
                      <tr
                        key={jd.id}
                        onClick={() => openJd(jd.id)}
                        className="group cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-[#172033]"
                      >
                        <td>
                          <button
                            type="button"
                            className="flex items-center gap-2.5 text-left"
                            onClick={(e) => {
                              e.stopPropagation()
                              openJd(jd.id)
                            }}
                          >
                            <span className="text-[14.5px] font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                              {jd.role}
                            </span>
                          </button>
                        </td>
                        <td>
                          {jd.level ? (
                            <span
                              className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${getJdLevelBadgeClass(jd.level)}`}
                            >
                              {jd.level}
                            </span>
                          ) : (
                            <span className="text-xs italic text-slate-400 dark:text-slate-500">
                              —
                            </span>
                          )}
                        </td>
                        <td>
                          {empLabel || modeLabel || workLocation ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[13.5px] font-medium text-slate-800 dark:text-slate-100">
                                {[empLabel, modeLabel]
                                  .filter(Boolean)
                                  .join(' · ') || '—'}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-400">
                                <svg
                                  width="12"
                                  height="12"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="shrink-0 opacity-80"
                                  aria-hidden="true"
                                >
                                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                  <circle cx="12" cy="10" r="3" />
                                </svg>
                                <span>
                                  {workLocation || 'Không có địa chỉ'}
                                </span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs italic text-slate-400 dark:text-slate-500">
                              — Chưa cập nhật
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${statusStyle.pill}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full shrink-0 ${statusStyle.dot}`}
                                aria-hidden="true"
                              />
                              {statusLabel}
                            </span>
                            {sessionSum && sessionSum.total > 0 && (
                              <span
                                className="text-[11px] text-slate-500 dark:text-slate-400 pl-1"
                                title={
                                  sessionSum.session?.assigned_hr_name
                                    ? `HR phụ trách: ${sessionSum.session.assigned_hr_name}`
                                    : undefined
                                }
                              >
                                {sessionSum.session?.status === 'OPEN'
                                  ? `Phiên #${sessionSum.session.intake_code || 'đang mở'}`
                                  : `${sessionSum.total} phiên (đã đóng)`}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-right">
                          <div className="flex flex-col items-end gap-0.5 tabular-nums">
                            <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                              {updatedDt.date}
                            </span>
                            {updatedDt.time && (
                              <span className="text-xs text-slate-400 dark:text-slate-500">
                                {updatedDt.time}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <DataTablePagination
              page={page}
              pageSize={PAGE_SIZE}
              total={totalItems}
              onPageChange={setPage}
              label="JD"
            />
          </>
        )}
      </section>

      {isFilterOpen && (
        <JdFilterDrawer
          draft={draftFilters}
          statusOptions={statusOptions}
          onPatchDraft={(patch) =>
            setDraftFilters((prev) => ({ ...prev, ...patch }))
          }
          onClose={() => setIsFilterOpen(false)}
          onApply={applyDraftFilters}
        />
      )}

      {/* Role-specific Editor Modals */}
      {hmDialog && perms.isHiringManager && (
        <HmJdDialog
          key={hmDialog.id || 'new'}
          id={hmDialog.id}
          onClose={() => setHmDialog(null)}
          onSaved={(jd) => setHmDialog({ id: jd.id })}
        />
      )}

      {hrmSelectedId && perms.isHrManager && (
        <HrManagerJdDialog
          id={hrmSelectedId}
          onClose={() => setHrmSelectedId(null)}
        />
      )}
    </main>
  )
}
