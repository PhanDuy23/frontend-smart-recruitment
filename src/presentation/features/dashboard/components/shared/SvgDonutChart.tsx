// Biểu đồ tròn SVG (donut chart) dùng chung trên dashboard.
import { useMemo, useState } from 'react'

export interface DonutSliceInput {
  key: string
  label: string
  count: number
  color: string
}

export interface SvgDonutChartProps {
  slices: DonutSliceInput[]
  total: number
  defaultCenterLabel: string
  formatHoverLabel: (slice: DonutSliceInput) => string
}

const DONUT_RADIUS = 74
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

export function SvgDonutChart({
  slices,
  total,
  defaultCenterLabel,
  formatHoverLabel,
}: SvgDonutChartProps) {
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null)

  const computedSlices = useMemo(() => {
    const nonZeroCount = slices.filter((s) => s.count > 0).length
    const gap = nonZeroCount > 1 ? 4 : 0

    let accumulatedOffset = 0
    return slices.map((slice) => {
      const percentage =
        total > 0 ? Math.round((slice.count / total) * 100) : 0
      const arcLength =
        total > 0 ? (slice.count / total) * DONUT_CIRCUMFERENCE : 0
      const visibleLength = Math.max(0, arcLength - gap)
      const dashArray = `${visibleLength} ${Math.max(0, DONUT_CIRCUMFERENCE - visibleLength)}`
      const dashOffset = -accumulatedOffset
      accumulatedOffset += arcLength

      return {
        ...slice,
        percentage,
        dashArray,
        dashOffset,
      }
    })
  }, [slices, total])

  const hoveredSlice = useMemo(() => {
    if (!hoveredSliceKey) return null
    return computedSlices.find((s) => s.key === hoveredSliceKey) || null
  }, [hoveredSliceKey, computedSlices])

  return (
    <>
      <div className="hrmc-donut-svg-wrap">
        <svg
          width="196"
          height="196"
          viewBox="0 0 196 196"
          style={{ overflow: 'visible' }}
        >
          <circle
            cx="98"
            cy="98"
            r={DONUT_RADIUS}
            fill="transparent"
            stroke="var(--hrmc-border)"
            strokeWidth="18"
          />
          {computedSlices.map((slice) => {
            if (slice.count === 0) return null
            const isHovered = hoveredSliceKey === slice.key
            return (
              <circle
                key={slice.key}
                cx="98"
                cy="98"
                r={DONUT_RADIUS}
                fill="transparent"
                stroke={slice.color}
                strokeWidth={isHovered ? 22 : 18}
                strokeDasharray={slice.dashArray}
                strokeDashoffset={slice.dashOffset}
                transform="rotate(-90 98 98)"
                style={{ cursor: 'pointer', transition: 'all 0.2s' }}
                onMouseEnter={() => setHoveredSliceKey(slice.key)}
                onMouseLeave={() => setHoveredSliceKey(null)}
              />
            )
          })}
        </svg>
        <div className="hrmc-donut-center">
          <strong>
            {hoveredSlice ? `${hoveredSlice.percentage}%` : total}
          </strong>
          <span>
            {hoveredSlice ? formatHoverLabel(hoveredSlice) : defaultCenterLabel}
          </span>
        </div>
      </div>

      <ul className="hrmc-legend">
        {computedSlices.map((slice) => (
          <li
            key={slice.key}
            onMouseEnter={() => setHoveredSliceKey(slice.key)}
            onMouseLeave={() => setHoveredSliceKey(null)}
            style={{ cursor: 'pointer' }}
          >
            <span>
              <i style={{ background: slice.color }} />
              {slice.label}
            </span>
            <strong>{slice.count}</strong>
            <small>{slice.percentage}%</small>
          </li>
        ))}
      </ul>
    </>
  )
}
