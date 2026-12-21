// Header dùng chung cho các màn đánh giá chất lượng AI.
import type { ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'

export type CvAiEvalTabId =
  | 'gemini-usage'
  | 'extraction-accuracy'
  | 'scoring-ranking-eval'

const NAV_TABS: ReadonlyArray<{
  id: CvAiEvalTabId
  to: '/gemini-usage' | '/extraction-accuracy' | '/scoring-ranking-eval'
  label: string
}> = [
  {
    id: 'gemini-usage',
    to: '/gemini-usage',
    label: 'Thống kê token Gemini',
  },
  {
    id: 'extraction-accuracy',
    to: '/extraction-accuracy',
    label: 'Độ chính xác trích xuất',
  },
  {
    id: 'scoring-ranking-eval',
    to: '/scoring-ranking-eval',
    label: 'Chấm điểm / xếp hạng',
  },
]

const SESSION_ROUTES = new Set<string>([
  '/extraction-accuracy',
  '/scoring-ranking-eval',
])

function sessionIdFromSearch(searchStr: string): string | undefined {
  const raw = new URLSearchParams(searchStr).get('session_id')
  if (raw && /^[0-9a-f-]{36}$/i.test(raw)) return raw
  return undefined
}

export interface CvAiEvalSectionHeaderProps {
  activeTab: CvAiEvalTabId
  title: string
  subtitle: ReactNode
  toolbar?: ReactNode
}

export function CvAiEvalSectionHeader({
  activeTab,
  title,
  subtitle,
  toolbar,
}: CvAiEvalSectionHeaderProps) {
  const location = useLocation()
  const sessionId = sessionIdFromSearch(location.searchStr)

  return (
    <header className="space-y-4">
      <nav
        aria-label="Đo lường chất lượng AI"
        className="flex flex-wrap gap-1 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-slate-50/90 dark:bg-[#0F1419] p-1"
      >
        {NAV_TABS.map((tab) => {
          const active = tab.id === activeTab
          const preserveSession =
            sessionId != null && SESSION_ROUTES.has(tab.to)
          return (
            <Link
              key={tab.id}
              to={tab.to}
              search={
                preserveSession ? { session_id: sessionId } : undefined
              }
              className={[
                'rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer',
                active
                  ? 'bg-white dark:bg-[#131926] text-teal-700 dark:text-teal-300 shadow-sm ring-1 ring-slate-200/80 dark:ring-[#222E42]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-[#131926]/60',
              ].join(' ')}
              aria-current={active ? 'page' : undefined}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {subtitle}
          </p>
        </div>
        {toolbar ? (
          <div className="flex flex-wrap items-center gap-3">{toolbar}</div>
        ) : null}
      </div>
    </header>
  )
}