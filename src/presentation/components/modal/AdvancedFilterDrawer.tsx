// Drawer bộ lọc nâng cao dạng khung dùng chung cho các màn danh sách.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

export interface FilterChipItem {
  key: string
  label: string
  onRemove: () => void
}

export function AdvancedFilterButton({
  id,
  activeCount,
  isOpen,
  disabled = false,
  onClick,
}: {
  id?: string
  activeCount: number
  isOpen: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      id={id}
      type="button"
      disabled={disabled}
      onClick={onClick}
      title="Bộ lọc nâng cao"
      aria-label="Bộ lọc nâng cao"
      className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold shadow-xs transition cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
        isOpen || activeCount > 0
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
      {activeCount > 0 && (
        <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-900">
          {activeCount}
        </span>
      )}
    </button>
  )
}

export function FilterChipsBar({
  chips,
  onClearAll,
  className = '',
}: {
  chips: FilterChipItem[]
  onClearAll: () => void
  className?: string
}) {
  if (chips.length === 0) return null

  return (
    <div className={`flex flex-wrap items-center gap-1.5 pt-3 ${className}`}>
      {chips.map((c) => (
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
        type="button"
        onClick={onClearAll}
        className="ml-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline cursor-pointer"
      >
        Xóa tất cả
      </button>
    </div>
  )
}

export function FilterDrawerSection({
  title,
  hasSelection = false,
  onClear,
  children,
}: {
  title: string
  hasSelection?: boolean
  onClear?: () => void
  children: ReactNode
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200/70 dark:border-[#1E2638] bg-slate-50/60 dark:bg-[#0E1522] p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          {title}
        </h4>
        {hasSelection && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
          >
            Bỏ chọn
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

export interface FilterOptionItem<T extends string> {
  value: T
  label: string
  count?: number
}

export function toggleMultiValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value]
}

export function FilterCheckboxGrid<T extends string>({
  options,
  selected,
  onToggle,
  columns = 2,
}: {
  options: readonly FilterOptionItem<T>[]
  selected: readonly T[]
  onToggle: (value: T) => void
  columns?: 2 | 3
}) {
  return (
    <div
      className={`grid grid-cols-1 gap-2 ${
        columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
      }`}
    >
      {options.map((opt) => {
        const checked = selected.includes(opt.value)
        return (
          <label
            key={opt.value}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              checked
                ? 'border-emerald-500/70 dark:border-emerald-500/60 bg-emerald-50/70 dark:bg-[#0E1D2D] text-emerald-950 dark:text-emerald-200 shadow-xs'
                : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-[#2E3C54]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(opt.value)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600 shrink-0"
              />
              <span className="truncate">{opt.label}</span>
            </span>
          </label>
        )
      })}
    </div>
  )
}

export function FilterOptionGrid<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string
  options: readonly FilterOptionItem<T>[]
  value: T
  onChange: (next: T) => void
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {options.map((opt) => {
        const checked = value === opt.value
        return (
          <label
            key={opt.value}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              checked
                ? 'border-emerald-500/70 dark:border-emerald-500/60 bg-emerald-50/70 dark:bg-[#0E1D2D] text-emerald-950 dark:text-emerald-200 shadow-xs'
                : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-[#2E3C54]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <input
                type="radio"
                name={name}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="h-3.5 w-3.5 border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600 shrink-0"
              />
              <span className="truncate">{opt.label}</span>
            </span>
          </label>
        )
      })}
    </div>
  )
}

export function SessionFilterSelect({
  ariaLabel,
  sessions,
  value,
  onChange,
  includeEmptyOption = false,
  showStatus = true,
}: {
  ariaLabel: string
  sessions: RecruitmentSession[]
  value: string
  onChange: (next: string) => void
  includeEmptyOption?: boolean
  showStatus?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    searchInputRef.current?.focus()
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
        setQuery('')
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open])

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === value) || null,
    [sessions, value],
  )

  const triggerLabel = useMemo(() => {
    if (value === '' && includeEmptyOption) {
      return '-- Chọn phiên tuyển dụng --'
    }
    if (value === 'ALL' || !selectedSession) {
      return `Tất cả phiên tuyển dụng (${sessions.length})`
    }
    const statusText = showStatus
      ? ` (${selectedSession.status === 'OPEN' ? 'Mở' : 'Đóng'})`
      : ''
    return `#${selectedSession.intake_code || selectedSession.jd_role} - ${selectedSession.jd_role || 'Vị trí'}${statusText}`
  }, [value, includeEmptyOption, selectedSession, sessions.length, showStatus])

  const normalizedQuery = normalizeSearchText(query)

  const showAllOption =
    !normalizedQuery || 'tat ca phien tuyen dung'.includes(normalizedQuery)

  const filteredSessions = useMemo(() => {
    if (!normalizedQuery) return sessions
    return sessions.filter((s) => {
      const statusText = s.status === 'OPEN' ? 'mo open' : 'dong closed'
      const haystack = normalizeSearchText(
        `${s.intake_code || ''} ${s.jd_role || ''} ${statusText}`,
      )
      return haystack.includes(normalizedQuery)
    })
  }, [sessions, normalizedQuery])

  const selectOption = (nextVal: string) => {
    onChange(nextVal)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => {
            if (prev) setQuery('')
            return !prev
          })
        }}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-xs hover:border-slate-300 dark:hover:border-[#2E3C54] focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition cursor-pointer"
      >
        <span className="truncate">{triggerLabel}</span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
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
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] p-2 shadow-xl space-y-2"
        >
          <div className="relative">
            <svg
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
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
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (filteredSessions.length === 1) {
                    selectOption(filteredSessions[0].id)
                  }
                }
              }}
              placeholder="Nhập mã phiên hoặc tên vị trí..."
              className="w-full rounded-lg border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] py-1.5 pl-8 pr-7 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 focus:bg-white dark:focus:bg-[#0E1522] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Xóa từ khóa lọc phiên"
                onClick={() => {
                  setQuery('')
                  searchInputRef.current?.focus()
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
            {showAllOption && (
              <button
                type="button"
                role="option"
                aria-selected={value === 'ALL'}
                onClick={() => selectOption('ALL')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                  value === 'ALL'
                    ? 'bg-emerald-50 dark:bg-[#0E1D2D] text-emerald-900 dark:text-emerald-200 font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2333]'
                }`}
              >
                <span className="truncate">
                  Tất cả phiên tuyển dụng ({sessions.length})
                </span>
              </button>
            )}

            {filteredSessions.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                Không tìm thấy phiên tuyển dụng phù hợp.
              </p>
            ) : (
              filteredSessions.map((s) => {
                const isSelected = value === s.id
                const isOpenSession = s.status === 'OPEN'
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => selectOption(s.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-[#0E1D2D] text-emerald-900 dark:text-emerald-200 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2333]'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono text-[11px] opacity-80">
                        #{s.intake_code || s.jd_role}
                      </span>{' '}
                      - {s.jd_role || 'Vị trí'}
                    </span>
                    {showStatus && (
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          isOpenSession
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {isOpenSession ? 'Mở' : 'Đóng'}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function AdvancedFilterDrawer({
  isOpen,
  title = 'Bộ lọc nâng cao',
  subtitle,
  onClose,
  onApply,
  children,
}: {
  isOpen: boolean
  title?: string
  subtitle: string
  onClose: () => void
  onApply: () => void
  children: ReactNode
}) {
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in-right relative flex h-full w-full max-w-[520px] flex-col border-l border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl"
      >
        <header className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-[#1E2638] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400">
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
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                {title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={`Đóng ${title.toLowerCase()}`}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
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
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>

        <footer className="shrink-0 border-t border-slate-200/80 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#0E1522] px-5 py-3.5">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={onApply}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
            >
              Áp dụng bộ lọc
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
