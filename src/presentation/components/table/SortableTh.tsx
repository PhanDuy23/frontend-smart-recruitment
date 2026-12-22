// Ô tiêu đề cột bảng có hỗ trợ sắp xếp tăng/giảm dùng chung.
import { type ReactNode } from 'react'

export interface SortableThProps {
  field?: string
  currentSortField?: string | null
  sortDirection?: 'asc' | 'desc'
  onSort?: (field: string) => void
  children: ReactNode
  align?: 'left' | 'center' | 'right'
  className?: string
  style?: React.CSSProperties
  /** Use recruitment-session table header styles (`.rs-data-table th`) */
  tableStyle?: 'default' | 'rs'
}

export function SortableTh({
  field,
  currentSortField,
  sortDirection = 'asc',
  onSort,
  children,
  align = 'left',
  className = '',
  style,
  tableStyle = 'default',
}: SortableThProps) {
  const isSortable = Boolean(field && onSort)
  const isActive = isSortable && field === currentSortField
  const useRs = tableStyle === 'rs'
  const thBase = useRs
    ? `rs-sortable-th ${isSortable ? 'rs-sortable-th--sortable' : ''} ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`
    : ''
  const alignClass =
    align === 'right'
      ? 'text-right justify-end'
      : align === 'center'
        ? 'text-center justify-center'
        : 'text-left justify-start'

  if (!isSortable) {
    return (
      <th
        style={style}
        className={
          useRs
            ? `${thBase} ${className}`
            : `px-4 py-3.5 text-[12px] font-bold text-slate-900 dark:text-white tracking-wider ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} ${className}`
        }
      >
        {children}
      </th>
    )
  }

  return (
    <th
      style={style}
      onClick={() => field && onSort && onSort(field)}
      className={
        useRs
          ? `group/th ${thBase} ${className}`
          : `group/th px-4 py-3.5 text-[12px] font-bold text-slate-900 dark:text-white tracking-wider cursor-pointer select-none transition hover:text-emerald-600 dark:hover:text-emerald-400 ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} ${className}`
      }
    >
      <div className={`inline-flex items-center gap-1.5 ${alignClass}`}>
        <span>{children}</span>
        <span
          className={`inline-flex items-center transition-colors ${isActive
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-400/60 group-hover/th:text-slate-600 dark:text-slate-500/60 dark:group-hover/th:text-slate-300'
            }`}
        >
          {isActive ? (
            sortDirection === 'asc' ? (
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 15l7-7 7 7"
                />
              </svg>
            ) : (
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            )
          ) : (
            <svg
              className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m7 15 5 5 5-5M7 9l5-5 5 5"
              />
            </svg>
          )}
        </span>
      </div>
    </th>
  )
}

export default SortableTh

