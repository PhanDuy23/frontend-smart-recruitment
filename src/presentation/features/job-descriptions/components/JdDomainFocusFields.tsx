// Bộ chọn nhiều mục (multi-combobox) cho lĩnh vực và trọng tâm kỹ thuật JD.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react'
import {
  COMMON_DOMAIN_SUGGESTIONS,
  TECHNICAL_FOCUS_GROUPS,
  TECHNICAL_FOCUS_OPTIONS,
  technicalFocusLabels,
} from '../constants'

function useDismissOnOutsideAndEscape(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
) {
  useEffect(() => {
    if (!open) return
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose()
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, onClose, ref])
}

export function DomainMultiCombobox({
  domains,
  onAdd,
  onRemove,
  editable,
  disabled,
}: {
  domains: string[]
  onAdd: (raw: string) => void
  onRemove: (idx: number) => void
  editable: boolean
  disabled: boolean
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useDismissOnOutsideAndEscape(containerRef, open, () => setOpen(false))

  const availableSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase()
    return COMMON_DOMAIN_SUGGESTIONS.filter((s) => {
      const already = domains.some((d) => d.toLowerCase() === s.toLowerCase())
      if (already) return false
      return !q || s.toLowerCase().includes(q)
    })
  }, [domains, query])

  const trimmed = query.trim()
  const canAddCustom =
    Boolean(trimmed) &&
    domains.length < 20 &&
    !domains.some((d) => d.toLowerCase() === trimmed.toLowerCase()) &&
    !COMMON_DOMAIN_SUGGESTIONS.some(
      (s) => s.toLowerCase() === trimmed.toLowerCase(),
    )

  const commitQuery = () => {
    if (!trimmed || disabled || domains.length >= 20) return
    onAdd(trimmed)
    setQuery('')
  }

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      if (trimmed) {
        commitQuery()
      } else if (availableSuggestions.length > 0 && domains.length < 20) {
        onAdd(availableSuggestions[0])
      }
    } else if (e.key === 'Backspace' && !query && domains.length > 0) {
      onRemove(domains.length - 1)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div className="space-y-2 mb-4" ref={containerRef}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Lĩnh vực sản phẩm / nghiệp vụ (Domains)
        </span>
        {domains.length > 0 && (
          <span className="text-[11px] text-slate-400">
            {domains.length}/20
          </span>
        )}
      </div>

      {!editable ? (
        domains.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {domains.map((domain, idx) => (
              <span
                key={`${domain}-${idx}`}
                className="inline-flex items-center rounded-full border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/30 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:text-sky-300"
              >
                {domain}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">
            Chưa thiết lập lĩnh vực.
          </p>
        )
      ) : (
        <div className="relative">
          <div
            onClick={() => {
              if (!disabled) {
                inputRef.current?.focus()
                setOpen(true)
              }
            }}
            className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 min-h-[42px] bg-white dark:bg-[#0E1522] transition ${
              open
                ? 'border-emerald-600 ring-2 ring-emerald-500/20'
                : 'border-slate-300 dark:border-slate-700'
            } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-text'}`}
          >
            {domains.map((domain, idx) => (
              <span
                key={`${domain}-${idx}`}
                className="inline-flex items-center gap-1 rounded-full border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:text-sky-300"
              >
                <span>{domain}</span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Xóa ${domain}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(idx)
                  }}
                  className="text-sky-500 hover:text-rose-500 font-bold leading-none cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              type="text"
              value={query}
              disabled={disabled || domains.length >= 20}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value)
                if (!open) setOpen(true)
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                domains.length >= 20
                  ? 'Đã đạt tối đa 20 lĩnh vực'
                  : domains.length > 0
                    ? 'Thêm lĩnh vực...'
                    : 'Chọn hoặc nhập lĩnh vực (VD: Fintech, SaaS...)'
              }
              className="!flex-1 !min-w-[160px] !w-auto !border-0 !bg-transparent !px-1 !py-1 !text-xs !outline-none focus:!outline-none focus:!ring-0 text-slate-800 dark:text-slate-100"
            />
          </div>

          {open && !disabled && (availableSuggestions.length > 0 || canAddCustom) && (
            <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xl p-2 max-h-56 overflow-y-auto">
              {canAddCustom && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={commitQuery}
                  className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer mb-1"
                >
                  + Thêm &ldquo;{trimmed}&rdquo;
                </button>
              )}
              {availableSuggestions.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Gợi ý phổ biến
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-1">
                    {availableSuggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        disabled={domains.length >= 20}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onAdd(suggestion)
                          setQuery('')
                          inputRef.current?.focus()
                        }}
                        className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1522] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer disabled:opacity-45"
                      >
                        + {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function TechnicalFocusMultiCombobox({
  selected,
  onToggle,
  onClear,
  editable,
  disabled,
}: {
  selected: string[]
  onToggle: (value: string) => void
  onClear: () => void
  editable: boolean
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useDismissOnOutsideAndEscape(containerRef, open, () => {
    setOpen(false)
    setSearch('')
  })

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => searchInputRef.current?.focus())
      return () => cancelAnimationFrame(id)
    }
  }, [open])

  const groupedOptions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return TECHNICAL_FOCUS_GROUPS.map((group) => {
      const groupMatches = group.toLowerCase().includes(q)
      const items = TECHNICAL_FOCUS_OPTIONS.filter((opt) => {
        if (opt.group !== group) return false
        if (!q || groupMatches) return true
        return (
          opt.label.toLowerCase().includes(q) ||
          opt.value.toLowerCase().includes(q)
        )
      })
      return { group, items }
    }).filter((g) => g.items.length > 0)
  }, [search])

  return (
    <div className="space-y-2" ref={containerRef}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Trọng tâm kỹ thuật (Technical Focus)
        </span>
        <div className="flex items-center gap-2.5">
          {selected.length > 0 && (
            <span className="text-[11px] text-slate-400">
              {selected.length}/30
            </span>
          )}
          {editable && selected.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={onClear}
              className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 transition cursor-pointer disabled:opacity-45"
            >
              Xóa tất cả
            </button>
          )}
        </div>
      </div>

      {!editable ? (
        selected.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {selected.map((val) => (
              <span
                key={val}
                className="inline-flex items-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
              >
                {technicalFocusLabels[val] || val}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">
            Chưa thiết lập trọng tâm kỹ thuật.
          </p>
        )
      ) : (
        <div className="relative">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1522] px-2.5 py-2 min-h-[42px]">
            {selected.map((val) => (
              <span
                key={val}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <span>{technicalFocusLabels[val] || val}</span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Xóa ${technicalFocusLabels[val] || val}`}
                  onClick={() => onToggle(val)}
                  className="text-emerald-600 dark:text-emerald-400 hover:text-rose-500 font-bold leading-none cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              disabled={disabled}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer disabled:opacity-45"
            >
              <span>+ Chọn trọng tâm kỹ thuật</span>
              <span className="text-[10px] opacity-70">{open ? '▲' : '▼'}</span>
            </button>
          </div>

          {open && !disabled && (
            <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xl p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const first = groupedOptions[0]?.items[0]
                      if (first) onToggle(first.value)
                    } else if (e.key === 'Escape') {
                      e.stopPropagation()
                      setOpen(false)
                      setSearch('')
                    }
                  }}
                  placeholder="Tìm theo tên hoặc nhóm (VD: Frontend, API, Cloud)..."
                  className="!text-xs !py-1.5 !px-3"
                />
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    setSearch('')
                  }}
                  className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Xong
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                {groupedOptions.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400 italic">
                    Không tìm thấy trọng tâm kỹ thuật phù hợp.
                  </p>
                ) : (
                  groupedOptions.map(({ group, items }) => (
                    <div key={group} className="space-y-1.5">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {group}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {items.map((opt) => {
                          const active = selected.includes(opt.value)
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={!active && selected.length >= 30}
                              onClick={() => onToggle(opt.value)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer disabled:opacity-45 ${
                                active
                                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0E1522] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                              }`}
                            >
                              {active ? '✓ ' : ''}
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
