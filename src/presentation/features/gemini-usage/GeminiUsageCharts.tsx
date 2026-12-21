// Các biểu đồ thống kê lượt gọi, token và thời gian xử lý Gemini AI.
import { palette } from '../process-intelligence/OperationsCharts'
import {
  formatComparisonMetricValue,
  type ProfileDepthComparisonMetric,
} from './geminiUsageModel'

export function DonutShare({
  rows,
}: {
  rows: { label: string; value: number }[]
}) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  if (total <= 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
        Không có lượt gọi nào để hiển thị.
      </p>
    )
  }

  let acc = 0
  const stops: string[] = []
  rows.forEach((row, index) => {
    const start = (acc / total) * 100
    acc += row.value
    const end = (acc / total) * 100
    const color = palette[index % palette.length]
    stops.push(`${color} ${start}% ${end}%`)
  })

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
      <div
        className="relative shrink-0 rounded-full"
        style={{
          width: 168,
          height: 168,
          background: `conic-gradient(${stops.join(', ')})`,
        }}
        aria-hidden
      >
        <div className="absolute inset-[22%] rounded-full bg-white dark:bg-[#131926] flex items-center justify-center text-center px-2">
          <div>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {total}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              lượt gọi
            </p>
          </div>
        </div>
      </div>
      <ul className="flex-1 space-y-2 text-xs w-full">
        {rows.map((row, index) => {
          const pct = (row.value / total) * 100
          const color = palette[index % palette.length]
          return (
            <li
              key={row.label}
              className="flex items-center justify-between gap-3 text-slate-700 dark:text-slate-200"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ background: color }}
                />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {row.value} ({pct.toFixed(0)}%)
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function HorizontalStackedBars({
  rows,
}: {
  rows: {
    label: string
    prompt: number
    output: number
  }[]
}) {
  const max = Math.max(1, ...rows.map((r) => r.prompt + r.output))
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const total = row.prompt + row.output
        const promptW = (row.prompt / max) * 100
        const outputW = (row.output / max) * 100
        return (
          <div key={row.label}>
            <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1 gap-2">
              <span className="truncate">{row.label}</span>
              <span className="tabular-nums shrink-0">{total.toLocaleString()}</span>
            </div>
            <div className="flex h-3 rounded-md overflow-hidden bg-slate-100 dark:bg-[#0F1419]">
              {row.prompt > 0 ? (
                <BarSegment
                  widthPct={promptW}
                  color="#0F766E"
                  title={`Prompt: ${row.prompt.toLocaleString()}`}
                />
              ) : null}
              {row.output > 0 ? (
                <BarSegment
                  widthPct={outputW}
                  color="#5EEAD4"
                  title={`Output: ${row.output.toLocaleString()}`}
                />
              ) : null}
            </div>
          </div>
        )
      })}
      <div className="flex gap-4 text-[10px] text-slate-500 dark:text-slate-400 pt-1">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-[#0F766E]" />
          Prompt tokens
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-[#5EEAD4]" />
          Output tokens
        </span>
      </div>
    </div>
  )
}

export function VerticalBars({
  rows,
  formatValue,
}: {
  rows: { label: string; value: number }[]
  formatValue: (n: number) => string
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="flex items-end gap-3 h-[220px] pt-4 border-b border-slate-100 dark:border-[#222E42]">
      {rows.map((row, index) => {
        const h = (row.value / max) * 100
        const color = palette[index % palette.length]
        return (
          <div
            key={row.label}
            className="flex-1 min-w-0 flex flex-col items-center gap-2 h-full justify-end"
          >
            <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400 text-center">
              {formatValue(row.value)}
            </span>
            <BarColumn
              heightPct={h}
              color={color}
              title={`${row.label}: ${formatValue(row.value)}`}
            />
            <span className="text-[10px] text-slate-600 dark:text-slate-300 text-center leading-tight line-clamp-2 w-full">
              {row.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function BarSegment({
  widthPct,
  color,
  title,
}: {
  widthPct: number
  color: string
  title: string
}) {
  return (
    <div
      className="h-full transition-all"
      style={{ width: `${widthPct}%`, background: color }}
      title={title}
    />
  )
}

function BarColumn({
  heightPct,
  color,
  title,
}: {
  heightPct: number
  color: string
  title: string
}) {
  return (
    <div
      className="w-full max-w-[48px] rounded-t-md transition-all"
      style={{ height: `${heightPct}%`, background: color, minHeight: 4 }}
      title={title}
    />
  )
}

const PROFILE_COLOR = '#0F766E'
const DEPTH_COLOR = '#14B8A6'

export function ProfileDepthGroupedBars({
  rows,
}: {
  rows: {
    label: string
    profileValue: number | null
    depthValue: number | null
    kind: ProfileDepthComparisonMetric['kind']
  }[]
}) {
  const values = rows.flatMap((r) =>
    [r.profileValue, r.depthValue].filter(
      (v): v is number => v != null && Number.isFinite(v),
    ),
  )
  const max = Math.max(1, ...values)
  if (rows.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
        Chưa có dữ liệu by_operation.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const profileW =
          row.profileValue != null ? (row.profileValue / max) * 100 : 0
        const depthW =
          row.depthValue != null ? (row.depthValue / max) * 100 : 0
        return (
          <div key={row.label}>
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {row.label}
            </p>
            <div className="space-y-1.5">
              <GroupedBarRow
                color={PROFILE_COLOR}
                label="cv_profile"
                widthPct={profileW}
                valueLabel={
                  row.profileValue != null
                    ? formatComparisonMetricValue(row.kind, row.profileValue)
                    : '—'
                }
              />
              <GroupedBarRow
                color={DEPTH_COLOR}
                label="cv_depth"
                widthPct={depthW}
                valueLabel={
                  row.depthValue != null
                    ? formatComparisonMetricValue(row.kind, row.depthValue)
                    : '—'
                }
              />
            </div>
          </div>
        )
      })}
      <div className="flex gap-4 text-[10px] text-slate-500 dark:text-slate-400 pt-1">
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: PROFILE_COLOR }}
          />
          cv_profile
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: DEPTH_COLOR }}
          />
          cv_depth
        </span>
      </div>
    </div>
  )
}

function GroupedBarRow({
  color,
  label,
  widthPct,
  valueLabel,
}: {
  color: string
  label: string
  widthPct: number
  valueLabel: string
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[72px] shrink-0 text-[10px] text-slate-500 dark:text-slate-400 truncate">
        {label}
      </span>
      <div className="flex-1 h-2.5 rounded-md overflow-hidden bg-slate-100 dark:bg-[#0F1419]">
        <BarSegment
          widthPct={widthPct}
          color={color}
          title={`${label}: ${valueLabel}`}
        />
      </div>
      <span className="w-[72px] shrink-0 text-right text-[10px] tabular-nums text-slate-600 dark:text-slate-300">
        {valueLabel}
      </span>
    </div>
  )
}

export function ProfileDepthLineChart({
  points,
  profileValues,
  depthValues,
  formatValue,
}: {
  points: { xLabel: string; file_name: string; recorded_at: string }[]
  profileValues: Array<number | null>
  depthValues: Array<number | null>
  formatValue: (n: number) => string
}) {
  const width = 640
  const height = 260
  const pad = { top: 16, right: 20, bottom: 44, left: 52 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const allValues = [...profileValues, ...depthValues].filter(
    (v): v is number => v != null && Number.isFinite(v),
  )
  if (points.length === 0 || allValues.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
        Chưa có dữ liệu cv_profile / cv_depth theo thời gian.
      </p>
    )
  }

  const maxY = Math.max(1, ...allValues)
  const n = points.length
  const xAt = (i: number) =>
    n <= 1 ? pad.left + innerW / 2 : pad.left + (i / (n - 1)) * innerW
  const yAt = (v: number) => pad.top + innerH - (v / maxY) * innerH

  const profilePath = seriesPath(profileValues, xAt, yAt)
  const depthPath = seriesPath(depthValues, xAt, yAt)

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    y: pad.top + innerH - t * innerH,
    label: formatValue(maxY * t),
  }))

  const xLabelIndexes = pickXLabelIndexes(n)

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[320px] max-h-[280px]"
        role="img"
        aria-label="Biểu đồ đường profile và depth"
      >
        {yTicks.map((tick) => (
          <g key={tick.label}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={tick.y}
              y2={tick.y}
              stroke="currentColor"
              className="text-slate-200 dark:text-[#222E42]"
              strokeDasharray="4 4"
            />
            <text
              x={pad.left - 6}
              y={tick.y + 3}
              textAnchor="end"
              className="fill-slate-500 dark:fill-slate-400"
              fontSize={9}
            >
              {tick.label}
            </text>
          </g>
        ))}
        <path
          d={profilePath}
          fill="none"
          stroke={PROFILE_COLOR}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d={depthPath}
          fill="none"
          stroke={DEPTH_COLOR}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {profileValues.map((v, i) =>
          v == null ? null : (
            <circle
              key={`p-${i}`}
              cx={xAt(i)}
              cy={yAt(v)}
              r={3.5}
              fill={PROFILE_COLOR}
            >
              <title>
                {pointTitle(points[i], 'Profile', formatValue(v))}
              </title>
            </circle>
          ),
        )}
        {depthValues.map((v, i) =>
          v == null ? null : (
            <circle
              key={`d-${i}`}
              cx={xAt(i)}
              cy={yAt(v)}
              r={3.5}
              fill={DEPTH_COLOR}
            >
              <title>{pointTitle(points[i], 'Depth', formatValue(v))}</title>
            </circle>
          ),
        )}
        {xLabelIndexes.map((i) => (
          <text
            key={i}
            x={xAt(i)}
            y={height - 10}
            textAnchor="middle"
            className="fill-slate-500 dark:fill-slate-400"
            fontSize={8}
          >
            {points[i]?.xLabel ?? ''}
          </text>
        ))}
      </svg>
      <div className="flex gap-4 text-[10px] text-slate-500 dark:text-slate-400 pt-1 justify-center">
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ background: PROFILE_COLOR }}
          />
          cv_profile
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ background: DEPTH_COLOR }}
          />
          cv_depth
        </span>
      </div>
    </div>
  )
}

function pointTitle(
  point: { file_name: string; recorded_at: string; xLabel: string },
  series: string,
  valueLabel: string,
) {
  return `${point.file_name}\n${series}: ${valueLabel}\n${point.xLabel}`
}

function seriesPath(
  values: Array<number | null>,
  xAt: (i: number) => number,
  yAt: (v: number) => number,
): string {
  const parts: string[] = []
  let drawing = false
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (v == null) {
      drawing = false
      continue
    }
    const seg = `${drawing ? 'L' : 'M'} ${xAt(i)} ${yAt(v)}`
    parts.push(seg)
    drawing = true
  }
  return parts.join(' ')
}

function pickXLabelIndexes(n: number): number[] {
  if (n <= 0) return []
  if (n <= 6) return Array.from({ length: n }, (_, i) => i)
  const steps = 5
  const indexes = new Set<number>()
  for (let s = 0; s <= steps; s++) {
    indexes.add(Math.round((s / steps) * (n - 1)))
  }
  return [...indexes].sort((a, b) => a - b)
}