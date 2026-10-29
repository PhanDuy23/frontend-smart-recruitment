import type { DashboardMetric } from '../types'

interface DashboardMetricsProps {
  metrics: DashboardMetric[]
}

const THEME_STYLES: Record<
  NonNullable<DashboardMetric['theme']>,
  { card: string; label: string; value: string; sub: string }
> = {
  default: {
    card: 'border-stone-200/90 bg-white',
    label: 'text-stone-500',
    value: 'text-stone-900',
    sub: 'text-stone-400',
  },
  amber: {
    card: 'border-amber-200/90 bg-amber-50/50',
    label: 'text-amber-700',
    value: 'text-amber-950',
    sub: 'text-amber-700/80',
  },
  emerald: {
    card: 'border-emerald-200/90 bg-emerald-50/50',
    label: 'text-emerald-700',
    value: 'text-emerald-950',
    sub: 'text-emerald-700/80',
  },
  sky: {
    card: 'border-sky-200/90 bg-sky-50/50',
    label: 'text-sky-700',
    value: 'text-sky-950',
    sub: 'text-sky-700/80',
  },
  purple: {
    card: 'border-purple-200/90 bg-purple-50/50',
    label: 'text-purple-700',
    value: 'text-purple-950',
    sub: 'text-purple-700/80',
  },
  rose: {
    card: 'border-rose-200/90 bg-rose-50/50',
    label: 'text-rose-700',
    value: 'text-rose-950',
    sub: 'text-rose-700/80',
  },
}

export default function DashboardMetrics({ metrics }: DashboardMetricsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {metrics.map((m) => {
        const theme = THEME_STYLES[m.theme || 'default']
        return (
          <div
            key={m.id}
            className={`rounded-2xl border p-4 sm:p-5 shadow-sm transition hover:shadow-md ${theme.card}`}
          >
            <div
              className={`text-[11px] font-bold uppercase tracking-wider ${theme.label}`}
            >
              {m.label}
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${theme.value}`}
              >
                {m.value}
              </span>
              {m.trend && (
                <span
                  className={`inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded ${
                    m.trend.isPositive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {m.trend.isPositive ? '↑' : '↓'} {m.trend.value}
                </span>
              )}
            </div>

            {m.subtext && (
              <p className={`mt-1.5 text-xs font-medium ${theme.sub}`}>
                {m.subtext}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
