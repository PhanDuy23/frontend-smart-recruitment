// Panel xem trước email ứng viên sau khi nội suy các biến {{...}}.
import { type FC } from 'react'
import {
  interpolateVariables,
  renderFilledPreview,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'

export interface EmailPreviewPanelProps {
  senderText: string
  recipientText: string
  subject: string
  body: string
  resolvedVariables: Record<string, string>
  showPreviewBadge?: boolean
  hintText?: string
  onEditClick?: () => void
  bodyHeightClassName?: string
}

export const EmailPreviewPanel: FC<EmailPreviewPanelProps> = ({
  senderText,
  recipientText,
  subject,
  body,
  resolvedVariables,
  showPreviewBadge = false,
  hintText,
  onEditClick,
  bodyHeightClassName = 'min-h-[160px] max-h-[280px]',
}) => {
  return (
    <div
      key="email-preview-mode"
      className="flex flex-col rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50/60 dark:bg-slate-900/50 p-4 space-y-3"
    >
      {/* Simulated Email Metadata */}
      <div className="rounded-xl border border-stone-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-3.5 space-y-2 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-stone-600 dark:text-slate-300">
            <span className="font-bold text-stone-700 dark:text-slate-200">
              Người gửi:
            </span>
            <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
              {senderText}
            </span>
          </div>
          {showPreviewBadge && (
            <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                Xem trước
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-slate-300">
          <span className="font-bold text-stone-700 dark:text-slate-200">
            Người nhận:
          </span>
          <span className="font-mono text-stone-800 dark:text-slate-100 font-semibold">
            {recipientText}
          </span>
        </div>
        <div className="flex items-baseline gap-2 text-xs border-t border-stone-100 dark:border-slate-700/60 pt-2">
          <span className="font-bold text-stone-700 dark:text-slate-200 shrink-0">
            Tiêu đề:
          </span>
          <span className="font-bold text-stone-900 dark:text-white">
            {interpolateVariables(subject, resolvedVariables)}
          </span>
        </div>
      </div>

      {/* Simulated Email Body with Filled Variables */}
      <div
        className={`${bodyHeightClassName} rounded-xl border border-stone-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-4 shadow-2xs overflow-y-auto`}
      >
        <div className="text-xs leading-relaxed text-stone-800 dark:text-slate-100 whitespace-pre-wrap font-sans">
          {renderFilledPreview(body, resolvedVariables)}
        </div>
      </div>

      {(hintText || onEditClick) && (
        <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 pt-0.5">
          <span>{hintText || ''}</span>
          {onEditClick && (
            <button
              type="button"
              onClick={onEditClick}
              className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline cursor-pointer"
            >
              Chỉnh sửa lại nội dung →
            </button>
          )}
        </div>
      )}
    </div>
  )
}
