// Thanh phân trang dùng chung cho các bảng dữ liệu.
import { useMemo } from 'react'

export interface DataTablePaginationProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  pageSizeOptions?: number[]
  label?: string
  className?: string
}

export function DataTablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [8, 10, 20, 50],
  label = 'bản ghi',
  className = '',
}: DataTablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, total)

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      if (page <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages)
      } else if (page >= totalPages - 2) {
        pages.push(
          1,
          '...',
          totalPages - 3,
          totalPages - 2,
          totalPages - 1,
          totalPages,
        )
      } else {
        pages.push(1, '...', page - 1, page, page + 1, '...', totalPages)
      }
    }
    return pages
  }, [page, totalPages])

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200/80 dark:border-[#222E42] px-6 py-4 bg-slate-50/50 dark:bg-[#101725] text-[11px] font-sans ${className}`}
    >
      {/* Left: Prev < Page numbers > Next */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
          aria-label="Trang trước"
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
              strokeWidth="2.5"
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        {pageNumbers.map((p, idx) => {
          if (p === '...') {
            return (
              <span
                key={`dots-${idx}`}
                className="px-1 text-slate-400 dark:text-slate-500 text-[11px] font-medium select-none"
              >
                ...
              </span>
            )
          }
          const pageNum = p as number
          const isActive = pageNum === page
          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              className={`flex h-8 min-w-[32px] px-2 items-center justify-center rounded-lg text-[12px] font-medium transition cursor-pointer ${isActive
                  ? 'bg-slate-900 text-white dark:bg-[#1C2638] dark:text-white border border-slate-800 dark:border-[#2E3C54] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#151D2C] hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              {pageNum}
            </button>
          )
        })}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
          aria-label="Trang sau"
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
              strokeWidth="2.5"
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>

      {/* Right: Hiển thị X - Y trong tổng số Z + Hiển thị N select */}
      <div className="flex items-center gap-3">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Hiển thị{' '}
          <strong className="font-semibold text-slate-700 dark:text-slate-200">
            {total === 0
              ? 0
              : rangeStart === rangeEnd
                ? rangeStart
                : `${rangeStart} - ${rangeEnd}`}
          </strong>{' '}
          trong tổng số{' '}
          <strong className="font-semibold text-slate-700 dark:text-slate-200">
            {total}
          </strong>{' '}
          {label}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <label htmlFor="datatable-page-size" className="sr-only">
              Số bản ghi mỗi trang
            </label>
            <select
              id="datatable-page-size"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  Hiển thị {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  )
}

export default DataTablePagination

