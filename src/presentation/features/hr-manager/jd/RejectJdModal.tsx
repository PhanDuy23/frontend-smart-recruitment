import type { FC } from 'react'

export interface RejectJdModalProps {
  isOpen: boolean
  isPending: boolean
  reason: string
  error?: string
  title?: string
  description?: string
  confirmText?: string
  onChangeReason: (value: string) => void
  onClose: () => void
  onConfirm: () => void
}

export const RejectJdModal: FC<RejectJdModalProps> = ({
  isOpen,
  isPending,
  reason,
  error,
  title = 'Từ chối yêu cầu JD',
  description = 'Hiring Manager sẽ nhận được thông báo kèm lý do từ chối để cập nhật lại JD.',
  confirmText = '✕ Xác nhận từ chối',
  onChangeReason,
  onClose,
  onConfirm,
}) => {
  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={() => {
        if (!isPending) onClose()
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all flex flex-col animate-zoomIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-lg">
              ⚠
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            aria-label="Đóng"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {/* Textarea */}
        <div className="space-y-1.5 mb-5">
          <label
            htmlFor="hrm-reject-modal-reason"
            className="block text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            Lý do từ chối <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="hrm-reject-modal-reason"
            autoFocus
            rows={4}
            maxLength={2000}
            value={reason}
            disabled={isPending}
            onChange={(e) => onChangeReason(e.target.value)}
            placeholder="Nhập lý do cụ thể từ chối yêu cầu JD này (bắt buộc, tối đa 2000 ký tự)..."
            className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50/50 dark:bg-[#0E1522] p-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none transition resize-none"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{error ? <span className="text-rose-600 dark:text-rose-400 font-medium">{error}</span> : 'Vui lòng cung cấp lý do rõ ràng để HM điều chỉnh'}</span>
            <span>{reason.length}/2000</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#1E2638]">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-[#263147] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2234] transition cursor-pointer disabled:opacity-50"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={isPending || !reason.trim()}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-sm hover:shadow active:scale-[0.98] transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            {isPending && (
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

