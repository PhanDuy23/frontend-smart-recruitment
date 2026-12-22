// Các biểu đồ thống kê độ chính xác trích xuất thông tin CV.
import { palette } from '@/presentation/features/process-intelligence/OperationsCharts'
import { formatAccuracyPct } from './extractionAccuracyModel'

export function DualRateBars({
  rows,
}: {
  rows: {
    label: string
    exact: number | null
    tolerance: number | null
  }[]
}) {
  const max = Math.max(
    1,
    ...rows.flatMap((r) => [
      r.exact ?? 0,
      r.tolerance ?? 0,
    ]),
  )
  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const exactW = ((row.exact ?? 0) / max) * 100
        const tolW = ((row.tolerance ?? 0) / max) * 100
        return (
          <div key={row.label}>
            <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1.5 gap-2">
              <span className="font-medium">{row.label}</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[10px]">
                <span className="w-20 shrink-0 text-slate-500">Exact</span>
                <div className="flex-1 h-2.5 rounded-md overflow-hidden bg-slate-100 dark:bg-[#0F1419]">
                  <div
                    className="h-full bg-[#0F766E]"
                    style={{ width: `${exactW}%`, minWidth: row.exact ? 4 : 0 }}
                    title={`Exact: ${formatAccuracyPct(row.exact)}`}
                  />
                </div>
                <span className="w-12 text-right tabular-nums shrink-0">
                  {formatAccuracyPct(row.exact)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="w-20 shrink-0 text-slate-500">± tháng</span>
                <div className="flex-1 h-2.5 rounded-md overflow-hidden bg-slate-100 dark:bg-[#0F1419]">
                  <div
                    className="h-full bg-[#5EEAD4]"
                    style={{
                      width: `${tolW}%`,
                      minWidth: row.tolerance ? 4 : 0,
                    }}
                    title={`Tolerance: ${formatAccuracyPct(row.tolerance)}`}
                  />
                </div>
                <span className="w-12 text-right tabular-nums shrink-0">
                  {formatAccuracyPct(row.tolerance)}
                </span>
              </div>
            </div>
          </div>
        )
      })}
      <div className="flex gap-4 text-[10px] text-slate-500 dark:text-slate-400 pt-1">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-[#0F766E]" />
          Khớp chính xác
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-[#5EEAD4]" />
          Có dung sai tháng
        </span>
      </div>
    </div>
  )
}

export function ListMetricsBars({
  rows,
}: {
  rows: {
    label: string
    precision: number
    recall: number
    f1: number
    spurious: number
  }[]
}) {
  const max = Math.max(
    1,
    ...rows.flatMap((r) => [r.precision, r.recall, r.f1, r.spurious]),
  )
  return (
    <div className="space-y-4">
      {rows.map((row, index) => {
        const color = palette[index % palette.length]
        const bar = (value: number, title: string) => (
          <div
            className="h-2 rounded-sm transition-all"
            style={{
              width: `${(value / max) * 100}%`,
              background: color,
              minWidth: value > 0 ? 4 : 0,
            }}
            title={title}
          />
        )
        return (
          <div key={row.label}>
            <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200 mb-2">
              {row.label}
            </p>
            <div className="space-y-1 text-[10px]">
              {[
                ['P', row.precision, 'Precision'],
                ['R', row.recall, 'Recall'],
                ['F1', row.f1, 'F1'],
                ['Spurious', row.spurious, 'Tỷ lệ mục thừa'],
              ].map(([short, val, name]) => (
                <div key={short} className="flex items-center gap-2">
                  <span className="w-14 shrink-0 text-slate-500">{name}</span>
                  <div className="flex-1 h-2 rounded-md overflow-hidden bg-slate-100 dark:bg-[#0F1419]">
                    {bar(Number(val), `${name}: ${formatAccuracyPct(Number(val))}`)}
                  </div>
                  <span className="w-12 text-right tabular-nums shrink-0">
                    {formatAccuracyPct(Number(val))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function VerticalAccuracyBars({
  rows,
}: {
  rows: { label: string; value: number | null }[]
}) {
  const numeric = rows.map((r) => r.value ?? 0)
  const max = Math.max(0.01, ...numeric)
  return (
    <div className="flex items-end gap-2 sm:gap-3 h-[220px] pt-4 border-b border-slate-100 dark:border-[#222E42]">
      {rows.map((row, index) => {
        const v = row.value ?? 0
        const h = (v / max) * 100
        const color = palette[index % palette.length]
        return (
          <div
            key={row.label}
            className="flex-1 min-w-0 flex flex-col items-center gap-2 h-full justify-end"
          >
            <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400 text-center">
              {formatAccuracyPct(row.value)}
            </span>
            <div
              className="w-full max-w-[40px] rounded-t-md transition-all"
              style={{ height: `${h}%`, background: color, minHeight: 4 }}
              title={`${row.label}: ${formatAccuracyPct(row.value)}`}
            />
            <span className="text-[9px] text-slate-600 dark:text-slate-300 text-center leading-tight line-clamp-3 w-full px-0.5">
              {row.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}