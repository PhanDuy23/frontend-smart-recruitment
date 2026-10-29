import { Link } from '@tanstack/react-router'
import type { DashboardActionItem } from '../types'

interface ActionItemsWidgetProps {
  items: DashboardActionItem[]
  onItemAction?: (item: DashboardActionItem) => void
}

export default function ActionItemsWidget({
  items,
  onItemAction,
}: ActionItemsWidgetProps) {
  if (!items || items.length === 0) return null

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 border border-amber-500/20">
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-stone-900">
              Việc cần làm của bạn
            </h2>
            <p className="text-xs text-stone-500">
              Nhiệm vụ ưu tiên cần xử lý theo vai trò của bạn hôm nay
            </p>
          </div>
        </div>

        <span className="text-xs font-bold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
          {items.length} nhiệm vụ
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between p-4 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-50 hover:border-stone-300 transition group"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    item.priority === 'high'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : item.priority === 'medium'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-stone-100 text-stone-600 border-stone-200'
                  }`}
                >
                  {item.badgeText}
                </span>

                <span className="text-[11px] font-mono text-stone-400">
                  Ưu tiên {item.priority}
                </span>
              </div>

              <h4 className="text-xs sm:text-sm font-bold text-stone-900 group-hover:text-stone-950 leading-snug">
                {item.title}
              </h4>
              <p className="mt-1 text-xs text-stone-500 leading-relaxed">
                {item.description}
              </p>
            </div>

            <div className="mt-3 pt-3 border-t border-stone-200/60 flex items-center justify-end">
              {item.actionUrl ? (
                <Link
                  to={item.actionUrl}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-900 hover:text-stone-700 transition"
                >
                  <span>{item.actionLabel}</span>
                  <svg
                    className="w-3.5 h-3.5"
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
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => onItemAction?.(item)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-900 hover:text-stone-700 transition"
                >
                  <span>{item.actionLabel}</span>
                  <svg
                    className="w-3.5 h-3.5"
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
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
