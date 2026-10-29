import type { RoleDashboardConfig } from '../types'

interface DashboardHeroProps {
  config: RoleDashboardConfig
  userName?: string
  onPrimaryAction: () => void
}

const BADGE_THEMES: Record<
  RoleDashboardConfig['badgeTheme'],
  { bg: string; text: string; dot: string; border: string }
> = {
  rose: {
    bg: 'bg-rose-950/40',
    text: 'text-rose-300',
    dot: 'bg-rose-400',
    border: 'border-rose-800/40',
  },
  purple: {
    bg: 'bg-purple-950/40',
    text: 'text-purple-300',
    dot: 'bg-purple-400',
    border: 'border-purple-800/40',
  },
  sky: {
    bg: 'bg-sky-950/40',
    text: 'text-sky-300',
    dot: 'bg-sky-400',
    border: 'border-sky-800/40',
  },
  amber: {
    bg: 'bg-amber-950/40',
    text: 'text-amber-300',
    dot: 'bg-amber-400',
    border: 'border-amber-800/40',
  },
  emerald: {
    bg: 'bg-emerald-950/40',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    border: 'border-emerald-800/40',
  },
}

export default function DashboardHero({
  config,
  userName = 'Thành viên',
  onPrimaryAction,
}: DashboardHeroProps) {
  const theme = BADGE_THEMES[config.badgeTheme]

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 sm:p-7 text-white shadow-md relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute -right-20 -top-20 w-80 h-80 bg-white/[0.03] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute right-40 -bottom-20 w-60 h-60 bg-amber-500/[0.03] rounded-full blur-2xl pointer-events-none" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative z-10">
        <div>
          {/* Role badge */}
          <div
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border mb-2.5 backdrop-blur-sm ${theme.bg} ${theme.text} ${theme.border}`}
          >
            <span
              className={`h-2 w-2 rounded-full animate-pulse ${theme.dot}`}
            />
            {config.badgeLabel}
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
            <span>Xin chào, {userName}</span>
            <span className="text-xl select-none">👋</span>
          </h1>

          <p className="mt-1.5 text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
            {config.roleSubtitle}
          </p>
        </div>

        {/* Primary Action Button */}
        <div className="shrink-0 flex items-center">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-stone-950 hover:bg-stone-100 font-bold px-5 py-3 text-xs sm:text-sm shadow-md hover:shadow-lg active:scale-[0.98] transition cursor-pointer"
          >
            <svg
              className="w-4 h-4 text-stone-900"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
                d="M12 4v16m8-8H4"
              />
            </svg>
            <span>{config.primaryAction.label}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
