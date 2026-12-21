// Các control UI dùng chung cho bộ lọc CV (Select, MenuSelect, StatusMultiSelect, TagInput).
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { type CvStatus } from '@/domain/models/CV'

export const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition dark:[color-scheme:dark]'

export const ChevronDown = () => (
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

export function Select<T extends string>({
  id,
  value,
  onChange,
  options,
  labels,
  placeholder,
  defaultValue = '',
  ariaLabel,
  className = '',
  disabled = false,
  dense = false,
  selectClassName,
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
  disabled?: boolean
  /** Compact padding for dense table/toolbar rows */
  dense?: boolean
  /** Replace default Tailwind skin on the native `<select>` */
  selectClassName?: string
}) {
  const isActive = Boolean(value) && value !== defaultValue
  const sizeCls = dense ? 'py-1.5 pl-2 pr-7 text-[11px]' : 'py-2 pl-3 pr-8 text-xs'
  const defaultSelectCls = `w-full appearance-none rounded-xl border ${sizeCls} font-semibold shadow-xs transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-600/15 dark:[color-scheme:dark] disabled:opacity-50 disabled:cursor-not-allowed ${
    isActive
      ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-[#0E1D2D] text-emerald-900 dark:text-emerald-200'
      : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-[#2E3C54] focus:border-emerald-600 dark:focus:border-emerald-500'
  }`
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T | '')}
        onClick={(e) => e.stopPropagation()}
        className={selectClassName ?? defaultSelectCls}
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

export function MenuSelect<T extends string>({
  id,
  value,
  options,
  labels,
  onChange,
  disabled = false,
  ariaLabel,
  className = '',
  triggerClassName = '',
  menuClassName = '',
  optionClassName = '',
  usePortal = false,
  portalAnchorRef,
  onTriggerClick,
}: {
  id: string
  value: T
  options: readonly T[]
  labels: Record<T, string>
  onChange: (next: T) => void
  disabled?: boolean
  ariaLabel?: string
  className?: string
  triggerClassName?: string
  menuClassName?: string
  optionClassName?: string
  /** Float menu above overflow containers (e.g. table cells). */
  usePortal?: boolean
  /** When set, portal menu aligns to this element (e.g. segmented control shell). */
  portalAnchorRef?: React.RefObject<HTMLElement | null>
  onTriggerClick?: (e: React.MouseEvent) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})

  useLayoutEffect(() => {
    if (!open || !usePortal || !triggerRef.current) return
    const update = () => {
      const anchor =
        portalAnchorRef?.current ?? triggerRef.current ?? null
      if (!anchor) return
      const rect = anchor.getBoundingClientRect()
      setMenuStyle({
        position: 'fixed',
        top: rect.bottom + 6,
        left: rect.left,
        width: rect.width,
        minWidth: Math.max(rect.width, 168),
        zIndex: 1100,
      })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open, usePortal, portalAnchorRef])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target)) return
      if ((event.target as Element).closest?.('.rs-menu-select-dropdown')) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, usePortal])

  const menu = open ? (
    <MenuSelectPanel
      role="listbox"
      aria-label={ariaLabel}
      className={`rs-menu-select-dropdown ${menuClassName}`}
      style={usePortal ? menuStyle : undefined}
    >
      {options.map((opt) => {
        const selected = opt === value
        return (
          <button
            key={opt}
            type="button"
            role="option"
            aria-selected={selected}
            className={`rs-menu-select-option ${selected ? 'is-selected' : ''} ${optionClassName}`}
            onClick={(e) => {
              e.stopPropagation()
              if (opt !== value) onChange(opt)
              setOpen(false)
            }}
          >
            {labels[opt]}
          </button>
        )
      })}
    </MenuSelectPanel>
  ) : null

  return (
    <div ref={rootRef} className={`rs-menu-select ${className}`}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={(e) => {
          onTriggerClick?.(e)
          e.stopPropagation()
          if (!disabled) setOpen((prev) => !prev)
        }}
        className={`rs-menu-select-trigger ${open ? 'is-open' : ''} ${triggerClassName} ${disabled ? 'is-disabled' : ''}`}
      >
        <span className="rs-menu-select-trigger-label">{labels[value]}</span>
        <svg
          className={`rs-menu-select-chevron ${open ? 'is-open' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>
      {usePortal
        ? menu
          ? createPortal(menu, document.body)
          : null
        : menu && <div className="rs-menu-select-anchor">{menu}</div>}
    </div>
  )
}

function MenuSelectPanel({
  className,
  style,
  children,
  role,
  'aria-label': ariaLabel,
}: {
  className?: string
  style?: CSSProperties
  children: ReactNode
  role?: string
  'aria-label'?: string
}) {
  return (
    <div role={role} aria-label={ariaLabel} className={className} style={style}>
      {children}
    </div>
  )
}

export function StatusMultiSelect({
  id,
  values,
  defaultValues,
  options,
  labels,
  onChange,
  ariaLabel,
  className = '',
}: {
  id: string
  values: CvStatus[]
  defaultValues: readonly CvStatus[]
  options: readonly CvStatus[]
  labels: Record<CvStatus, string>
  onChange: (next: CvStatus[]) => void
  ariaLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const isActive =
    values.length !== defaultValues.length ||
    values.some((v) => !defaultValues.includes(v))

  const triggerLabel =
    values.length === 0
      ? 'Tất cả trạng thái'
      : values.length === 1
        ? labels[values[0]]
        : values.length === options.length
          ? `Tất cả trạng thái (${options.length})`
          : `${labels[values[0]]} +${values.length - 1}`

  const toggleOption = (opt: CvStatus) => {
    const nextSet = new Set(values)
    if (nextSet.has(opt)) nextSet.delete(opt)
    else nextSet.add(opt)
    onChange(options.filter((item) => nextSet.has(item)))
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`relative w-full text-left appearance-none rounded-xl border py-2 pl-3 pr-8 text-xs font-semibold shadow-xs transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
          isActive
            ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-[#0E1D2D] text-emerald-900 dark:text-emerald-200'
            : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-[#2E3C54] focus:border-emerald-600 dark:focus:border-emerald-500'
        }`}
      >
        <span className="block truncate">{triggerLabel}</span>
        <ChevronDown />
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          aria-label={ariaLabel}
          className="absolute left-0 top-full z-30 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-2 shadow-xl"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#1E2638] px-1.5 pb-1.5 text-[11px]">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Trạng thái hồ sơ
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange([...options])}
                className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => onChange([...defaultValues])}
                className="font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:underline cursor-pointer"
              >
                Mặc định
              </button>
            </div>
          </div>

          <div className="space-y-0.5 max-h-60 overflow-y-auto">
            {options.map((opt) => {
              const checked = values.includes(opt)
              return (
                <label
                  key={opt}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition cursor-pointer ${
                    checked
                      ? 'bg-emerald-50/70 dark:bg-[#0E1D2D] text-emerald-950 dark:text-emerald-200'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2333]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOption(opt)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                  />
                  <span className="truncate">{labels[opt]}</span>
                </label>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function Field({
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

export function Section({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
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
export function TagInput({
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
