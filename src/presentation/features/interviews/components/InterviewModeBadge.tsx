// Badge hiển thị hình thức phỏng vấn (Online / Offline).
import { type FC } from 'react'

export interface InterviewModeBadgeProps {
  mode?: string | null
  location?: string | null
}

/**
 * Displays the scheduled interview format ("Trực tuyến" / "Trực tiếp") with
 * optional meeting link or office address underneath.
 */
export const InterviewModeBadge: FC<InterviewModeBadgeProps> = ({
  mode,
  location,
}) => {
  const normalized = String(mode || '').trim().toUpperCase()
  const loc = location?.trim() || ''

  if (!normalized && !loc) {
    return (
      <span className="text-[11px] italic text-stone-400 dark:text-slate-500">
        Chưa xác định
      </span>
    )
  }

  const isOffline =
    normalized === 'OFFLINE' ||
    normalized.includes('TRỰC TIẾP') ||
    normalized.includes('VĂN PHÒNG')

  return (
    <div className="space-y-0.5 max-w-[180px]">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
          isOffline
            ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
            : 'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${isOffline ? 'bg-amber-500' : 'bg-teal-500'}`}
        />
        {isOffline ? 'Trực tiếp' : 'Trực tuyến'}
      </span>
      {loc && (
        <p
          className="truncate text-[10px] text-stone-500 dark:text-slate-400"
          title={loc}
        >
          {loc}
        </p>
      )}
    </div>
  )
}
