import { useMemo, useState } from 'react'
import { type CvStatus } from '@/domain/models/CV'
import {
  FILTERABLE_CV_STATUSES,
  STATUS_CHART_COLORS,
  STATUS_LABELS,
} from '@/presentation/features/cv/cvHelpers'

export interface SessionCvStatusChartsProps {
  selectedStatuses: CvStatus[]
  statusCounts: Record<CvStatus, number>
  loading?: boolean
}

const DONUT_RADIUS = 56
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

export function SessionCvStatusCharts({
  selectedStatuses,
  statusCounts,
  loading = false,
}: SessionCvStatusChartsProps) {
  const [hoveredStatus, setHoveredStatus] = useState<CvStatus | null>(null)

  const items = useMemo(
    () =>
      FILTERABLE_CV_STATUSES.filter((s) => selectedStatuses.includes(s)).map(
        (status) => ({
          status,
          label: STATUS_LABELS[status],
          count: statusCounts[status] ?? 0,
          color: STATUS_CHART_COLORS[status],
        }),
      ),
    [selectedStatuses, statusCounts],
  )

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.count, 0),
    [items],
  )

  const maxCount = useMemo(
    () => Math.max(...items.map((item) => item.count), 1),
    [items],
  )

  const donutSlices = useMemo(() => {
    const nonZeroCount = items.filter((item) => item.count > 0).length
    const gap = nonZeroCount > 1 ? 3 : 0
    let accumulatedOffset = 0

    return items.map((item) => {
      const percentage = total > 0 ? Math.round((item.count / total) * 100) : 0
      const arcLength =
        total > 0 ? (item.count / total) * DONUT_CIRCUMFERENCE : 0
      const visibleLength = Math.max(0, arcLength - gap)
      const dashArray = `${visibleLength} ${Math.max(0, DONUT_CIRCUMFERENCE - visibleLength)}`
      const dashOffset = -accumulatedOffset
      accumulatedOffset += arcLength

      return {
        ...item,
        percentage,
        dashArray,
        dashOffset,
      }
    })
  }, [items, total])

  const hoveredSlice = useMemo(
    () => donutSlices.find((slice) => slice.status === hoveredStatus) || null,
    [donutSlices, hoveredStatus],
  )

  return (
    <div
      data-testid="cv-status-charts"
      className="grid grid-cols-1 lg:grid-cols-[3fr_7fr] gap-4"
    >
      {/* Left (~30%): Donut Chart */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            Tỉ lệ trạng thái
          </h3>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {total} CV
          </span>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-6 text-xs text-slate-400 dark:text-slate-500">
            Chưa chọn trạng thái
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4 my-auto">
            <div className="relative flex items-center justify-center shrink-0">
              <svg
                width="148"
                height="148"
                viewBox="0 0 148 148"
                className="overflow-visible"
                role="img"
                aria-label="Biểu đồ tròn tỉ lệ CV theo trạng thái"
              >
                <circle
                  cx="74"
                  cy="74"
                  r={DONUT_RADIUS}
                  fill="transparent"
                  stroke="currentColor"
                  className="text-slate-100 dark:text-[#1E293B]"
                  strokeWidth="15"
                />
                {donutSlices.map((slice) => {
                  if (slice.count === 0) return null
                  const isHovered = hoveredStatus === slice.status
                  return (
                    <circle
                      key={slice.status}
                      cx="74"
                      cy="74"
                      r={DONUT_RADIUS}
                      fill="transparent"
                      stroke={slice.color}
                      strokeWidth={isHovered ? 19 : 15}
                      strokeDasharray={slice.dashArray}
                      strokeDashoffset={slice.dashOffset}
                      transform="rotate(-90 74 74)"
                      style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                      onMouseEnter={() => setHoveredStatus(slice.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                    />
                  )
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <strong className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                  {hoveredSlice ? `${hoveredSlice.percentage}%` : total}
                </strong>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate max-w-[92px]">
                  {hoveredSlice ? hoveredSlice.label : 'HỒ SƠ'}
                </span>
              </div>
            </div>

            <ul className="w-full space-y-1.5 min-w-0">
              {donutSlices.map((slice) => (
                <li
                  key={slice.status}
                  onMouseEnter={() => setHoveredStatus(slice.status)}
                  onMouseLeave={() => setHoveredStatus(null)}
                  className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <i
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate">{slice.label}</span>
                  </span>
                  <span className="font-semibold tabular-nums shrink-0 text-slate-800 dark:text-slate-100">
                    {slice.percentage}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Right (~70%): Horizontal Bar Chart */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            Số lượng CV theo trạng thái
          </h3>
          <span className="rounded-full bg-slate-100 dark:bg-[#0E1522] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {loading ? 'Đang cập nhật...' : `${items.length} trạng thái`}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-6 text-xs text-slate-400 dark:text-slate-500">
            Tích chọn trạng thái ở bộ lọc để hiển thị biểu đồ cột.
          </div>
        ) : (
          <div className="space-y-2.5 my-auto">
            {items.map((item) => {
              const barPct =
                item.count > 0
                  ? Math.max(4, Math.round((item.count / maxCount) * 100))
                  : 0
              const sharePct =
                total > 0 ? Math.round((item.count / total) * 100) : 0

              return (
                <div
                  key={item.status}
                  data-testid="status-bar-row"
                  data-status={item.status}
                  onMouseEnter={() => setHoveredStatus(item.status)}
                  onMouseLeave={() => setHoveredStatus(null)}
                  className="flex items-center gap-3"
                >
                  <div className="w-32 sm:w-40 shrink-0 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  <div className="flex-1 h-7 rounded-lg bg-slate-100 dark:bg-[#0E1522] overflow-hidden relative">
                    <div
                      className="h-full rounded-lg transition-all duration-300"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>

                  <div className="w-24 shrink-0 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    <strong className="font-bold text-slate-900 dark:text-white">
                      {item.count}
                    </strong>{' '}
                    CV{' '}
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      ({sharePct}%)
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
