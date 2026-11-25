import { useState, useEffect, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { emailTemplateApi } from '@/infrastructure/services/emailTemplateApi'
import { interviewInvitationApi } from '@/infrastructure/services/interviewInvitationApi'
import { toast } from 'sonner'

export interface SendInterviewInvitationModalProps {
  isOpen: boolean
  onClose: () => void
  cv: CVDetail | null
  onSuccess?: () => void
}

export const SendInterviewInvitationModal: FC<SendInterviewInvitationModalProps> = ({
  isOpen,
  onClose,
  cv,
  onSuccess,
}) => {
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [loadingPreview, setLoadingPreview] = useState(false)

  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [fromEmail, setFromEmail] = useState('')
  const [replyTo, setReplyTo] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDrafting, setIsDrafting] = useState(false)

  // Load templates when modal opens
  useEffect(() => {
    if (!isOpen || !cv) return
    let active = true
    setLoadingTemplates(true)
    emailTemplateApi
      .list({ page: 1, page_size: 50, include_inactive: false })
      .then((res) => {
        if (!active) return
        const activeItems = res.items || []
        setTemplates(activeItems)
        const def = activeItems.find((t) => t.is_default) || activeItems[0]
        if (def) {
          setSelectedTemplateId(def.id)
        }
      })
      .catch(() => {
        // non-fatal
      })
      .finally(() => {
        if (active) setLoadingTemplates(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, cv])

  // Fetch preview when template changes or cv changes
  useEffect(() => {
    if (!isOpen || !cv || !selectedTemplateId) return
    let active = true
    setLoadingPreview(true)
    interviewInvitationApi
      .getPreview(cv.id, selectedTemplateId)
      .then((prev) => {
        if (!active) return
        setRecipient(prev.recipient || cv.candidate?.email || '')
        setSubject(prev.subject || '')
        setBody(prev.body || '')
        setFromEmail(prev.from_email || '')
        setReplyTo(prev.reply_to || '')
      })
      .catch((err: any) => {
        if (!active) return
        const fallbackRecipient = cv.candidate?.email || ''
        setRecipient(fallbackRecipient)
        const chosen = templates.find((t) => t.id === selectedTemplateId)
        if (chosen) {
          setSubject(chosen.subject || '')
          setBody(chosen.body || '')
        }
        const msg =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể lấy dữ liệu mẫu xem trước.'
        toast.warning(msg)
      })
      .finally(() => {
        if (active) setLoadingPreview(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, cv, selectedTemplateId, templates])

  if (!isOpen || !cv) return null

  const candidateName =
    cv.candidate?.full_name || cv.title || 'Ứng viên'

  // Detect un-rendered variables like {{interview_mode}} or {{interview_location}}
  const hasPlaceholders =
    /\{\{\s*([a-z_]+)\s*\}\}/.test(subject) ||
    /\{\{\s*([a-z_]+)\s*\}\}/.test(body)

  const quickFillOnline = () => {
    setBody((prev) =>
      prev
        .replace(/\{\{\s*interview_mode\s*\}\}/g, 'Trực tuyến qua Google Meet')
        .replace(
          /\{\{\s*interview_location\s*\}\}/g,
          'Link Google Meet: https://meet.google.com/abc-defg-hij',
        ),
    )
  }

  const quickFillOffline = () => {
    setBody((prev) =>
      prev
        .replace(/\{\{\s*interview_mode\s*\}\}/g, 'Phỏng vấn trực tiếp tại văn phòng')
        .replace(
          /\{\{\s*interview_location\s*\}\}/g,
          'Phòng họp tầng 5, Tòa nhà công ty',
        ),
    )
  }

  const handleSend = async () => {
    const trimmedRecipient = recipient.trim()
    const trimmedSubject = subject.trim()
    const trimmedBody = body.trim()

    if (!trimmedRecipient) {
      toast.error('Vui lòng nhập địa chỉ email người nhận.')
      return
    }
    if (!trimmedSubject) {
      toast.error('Vui lòng nhập tiêu đề email.')
      return
    }
    if (!trimmedBody) {
      toast.error('Vui lòng nhập nội dung email.')
      return
    }

    if (
      /\{\{\s*([a-z_]+)\s*\}\}/.test(trimmedSubject) ||
      /\{\{\s*([a-z_]+)\s*\}\}/.test(trimmedBody)
    ) {
      toast.error(
        'Thư còn chứa biến chưa điền dạng {{...}}. Vui lòng bổ sung hoặc xóa biến trước khi gửi.',
      )
      return
    }

    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0
            const v = c === 'x' ? r : (r & 0x3) | 0x8
            return v.toString(16)
          })

    setIsSubmitting(true)
    try {
      await interviewInvitationApi.send(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient,
        subject: trimmedSubject,
        body: trimmedBody,
      })
      toast.success(
        `Đã đưa thư mời phỏng vấn cho "${candidateName}" vào hàng đợi gửi qua Gmail.`,
      )
      onSuccess?.()
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể gửi thư mời phỏng vấn.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveDraft = async () => {
    const trimmedRecipient = recipient.trim()
    const trimmedSubject = subject.trim()
    const trimmedBody = body.trim()

    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0
            const v = c === 'x' ? r : (r & 0x3) | 0x8
            return v.toString(16)
          })

    setIsDrafting(true)
    try {
      await interviewInvitationApi.saveDraft(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient || null,
        subject: trimmedSubject,
        body: trimmedBody,
      })
      toast.success(`Đã lưu bản nháp thư mời phỏng vấn cho "${candidateName}".`)
      onSuccess?.()
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể lưu nháp.'
      toast.error(msg)
    } finally {
      setIsDrafting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn overflow-y-auto"
      onClick={() => {
        if (!isSubmitting && !isDrafting) onClose()
      }}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all flex flex-col my-8 animate-zoomIn max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                Gửi thư mời phỏng vấn
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gửi email tới ứng viên <span className="font-semibold text-slate-800 dark:text-slate-200">{candidateName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting || isDrafting}
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          {/* Lựa chọn Template */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#1A2234]/60 p-3">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="invitation-template-select" className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Chọn mẫu thư mời (Template) <span className="text-rose-500">*</span>
              </label>
              {loadingPreview && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 animate-pulse">
                  Đang nạp dữ liệu mẫu...
                </span>
              )}
            </div>
            <select
              id="invitation-template-select"
              value={selectedTemplateId}
              disabled={loadingTemplates || isSubmitting || isDrafting}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131926] py-2 px-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 cursor-pointer transition disabled:opacity-50"
            >
              {templates.length === 0 ? (
                <option value="">(Không có mẫu thư khả dụng)</option>
              ) : (
                templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} {tpl.is_default ? '★ (Mặc định)' : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Email người nhận */}
          <div>
            <label htmlFor="invitation-recipient" className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
              Người nhận (Email ứng viên) <span className="text-rose-500">*</span>
            </label>
            <input
              id="invitation-recipient"
              type="email"
              value={recipient}
              disabled={isSubmitting || isDrafting}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="ungvien@example.com"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] py-2 px-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition"
              required
            />
          </div>

          {/* Tiêu đề */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="invitation-subject" className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Tiêu đề email <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">{subject.length}/200</span>
            </div>
            <input
              id="invitation-subject"
              type="text"
              maxLength={200}
              value={subject}
              disabled={isSubmitting || isDrafting}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] py-2 px-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition font-mono"
              required
            />
          </div>

          {/* Cảnh báo biến còn sót */}
          {hasPlaceholders && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <span className="text-amber-600 dark:text-amber-400 font-bold">⚠️ Lưu ý:</span>
                <span>
                  Thư còn chứa biến placeholder dạng <code className="bg-amber-100 dark:bg-amber-900/50 px-1 py-0.5 rounded text-[11px]">{`{{...}}`}</code>. Bạn cần điền hình thức hoặc địa điểm phỏng vấn trước khi gửi.
                </span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Điền nhanh:</span>
                <button
                  type="button"
                  onClick={quickFillOnline}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-[#1A2234] border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition cursor-pointer"
                >
                  🌐 Phỏng vấn Online (Meet)
                </button>
                <button
                  type="button"
                  onClick={quickFillOffline}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-[#1A2234] border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition cursor-pointer"
                >
                  🏢 Phỏng vấn trực tiếp tại VP
                </button>
              </div>
            </div>
          )}

          {/* Nội dung */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="invitation-body" className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Nội dung email <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {body.length.toLocaleString()}/20,000
              </span>
            </div>
            <textarea
              id="invitation-body"
              rows={9}
              maxLength={20000}
              value={body}
              disabled={isSubmitting || isDrafting}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] p-3 text-xs font-normal text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition leading-relaxed"
              required
            />
          </div>

          {/* Footer note from / reply to */}
          {fromEmail && (
            <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-between pt-1">
              <span>Hộp thư gửi: <strong className="text-slate-600 dark:text-slate-300">{fromEmail}</strong></span>
              {replyTo && <span>Phản hồi về: <strong className="text-slate-600 dark:text-slate-300">{replyTo}</strong></span>}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 pt-4 mt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            disabled={isSubmitting || isDrafting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            Để sau
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting || isDrafting}
              onClick={handleSaveDraft}
              className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-xs hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer disabled:opacity-50"
            >
              {isDrafting ? 'Đang lưu...' : 'Lưu nháp'}
            </button>

            <button
              type="button"
              disabled={isSubmitting || isDrafting || hasPlaceholders}
              onClick={handleSend}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white px-5 py-2 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              title={hasPlaceholders ? 'Vui lòng hoàn thành các biến dạng {{...}} trước khi gửi' : 'Gửi thư mời phỏng vấn ngay'}
            >
              {isSubmitting ? (
                <svg className="w-3.5 h-3.5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              )}
              Gửi thư mời
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
export default SendInterviewInvitationModal
