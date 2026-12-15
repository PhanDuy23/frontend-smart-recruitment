import { useState, type ReactNode } from 'react'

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
