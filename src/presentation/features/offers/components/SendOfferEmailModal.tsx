import { useState, useEffect, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { emailTemplateApi } from '@/infrastructure/services/emailTemplateApi'
import { interviewInvitationApi } from '@/infrastructure/services/interviewInvitationApi'
import { useRepository } from '@/di/RepositoriesProvider'
import { serializeOfferDetails, type OfferDetails } from '../helpers'
import { toast } from 'sonner'

export interface SendOfferEmailModalProps {
  isOpen: boolean
  onClose: () => void
  cv: CVDetail | null
  offerDetails: OfferDetails
  onSuccess?: () => void
}

const DEFAULT_OFFER_BODY = `<p>Kính gửi <strong>{{candidate_name}}</strong>,</p>
<p>Ban Giám đốc và Bộ phận Nhân sự xin chúc mừng bạn đã xuất sắc vượt qua các vòng phỏng vấn cho vị trí <strong>{{position}}</strong> tại công ty chúng tôi.</p>
<p>Chúng tôi trân trọng gửi tới bạn lời mời nhận việc với các thông tin chi tiết như sau:</p>
<ul>
  <li><strong>Vị trí công việc:</strong> {{position}}</li>
  <li><strong>Mức thu nhập / Lương đề xuất:</strong> {{salary}}</li>
  <li><strong>Ngày bắt đầu làm việc:</strong> {{start_date}}</li>
  <li><strong>Địa điểm làm việc:</strong> Trụ sở công ty</li>
</ul>
<p>Vui lòng phản hồi xác nhận đồng ý nhận việc trước ngày <strong>{{deadline}}</strong> bằng cách phản hồi lại email này.</p>
<p>Nếu bạn có bất kỳ câu hỏi nào cần trao đổi thêm, xin vui lòng liên hệ trực tiếp với bộ phận nhân sự để được giải đáp.</p>
<p>Trân trọng,<br/><strong>Bộ phận Tuyển dụng & Nhân sự</strong></p>`

export const SendOfferEmailModal: FC<SendOfferEmailModalProps> = ({
  isOpen,
  onClose,
  cv,
  offerDetails,
  onSuccess,
}) => {
  const { cvRepository } = useRepository()
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('DEFAULT_OFFER')
  const [loadingTemplates, setLoadingTemplates] = useState(false)

  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'
  const positionTitle = cv?.title || 'Vị trí ứng tuyển'

  // Load templates on open
  useEffect(() => {
    if (!isOpen || !cv) return
    let active = true
    setLoadingTemplates(true)

    setRecipient(cv.candidate?.email || '')

    emailTemplateApi
      .list({ page: 1, page_size: 50, include_inactive: false })
      .then((res) => {
        if (!active) return
        setTemplates(res.items || [])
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

  // Populate subject & body based on chosen template or default
  useEffect(() => {
    if (!isOpen || !cv) return

    let rawSubject = `[Smart Recruitment] Thư mời nhận việc (Offer Letter) - {{position}} - {{candidate_name}}`
    let rawBody = DEFAULT_OFFER_BODY

    if (selectedTemplateId && selectedTemplateId !== 'DEFAULT_OFFER') {
      const chosen = templates.find((t) => t.id === selectedTemplateId)
      if (chosen) {
        rawSubject = chosen.subject || rawSubject
        rawBody = chosen.body || rawBody
      }
    }

    // Substitute variables
    const salaryVal = offerDetails.salary || 'Theo thỏa thuận'
    const startVal = offerDetails.startDate || 'Theo thỏa thuận khi nhận việc'
    const deadlineVal = offerDetails.deadline || 'Sớm nhất có thể'

    const processedSubject = rawSubject
      .replace(/\{\{\s*candidate_name\s*\}\}/g, candidateName)
      .replace(/\{\{\s*position\s*\}\}/g, positionTitle)
      .replace(/\{\{\s*salary\s*\}\}/g, salaryVal)
      .replace(/\{\{\s*start_date\s*\}\}/g, startVal)
      .replace(/\{\{\s*deadline\s*\}\}/g, deadlineVal)

    const processedBody = rawBody
      .replace(/\{\{\s*candidate_name\s*\}\}/g, candidateName)
      .replace(/\{\{\s*position\s*\}\}/g, positionTitle)
      .replace(/\{\{\s*salary\s*\}\}/g, salaryVal)
      .replace(/\{\{\s*start_date\s*\}\}/g, startVal)
      .replace(/\{\{\s*deadline\s*\}\}/g, deadlineVal)

    setSubject(processedSubject)
    setBody(processedBody)
  }, [isOpen, cv, selectedTemplateId, templates, offerDetails, candidateName, positionTitle])

  if (!isOpen || !cv) return null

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
      // 1. Send the email via Gmail API
      await interviewInvitationApi.send(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient,
        subject: trimmedSubject,
        body: trimmedBody,
      })

      // 2. Update offer status to OFFER_SENT
      const updatedDetails: OfferDetails = {
        ...offerDetails,
        status: 'OFFER_SENT',
      }
      await cvRepository.updateCvNote(cv.id, serializeOfferDetails(updatedDetails))

      toast.success(
        `Đã gửi thư mời nhận việc (Offer) tới ứng viên "${candidateName}" thành công!`,
      )
      onSuccess?.()
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể gửi thư mời nhận việc.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-[#222E42] dark:bg-[#131926]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              ✉️
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                Gửi thư mời nhận việc (Offer Letter)
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Gửi tới: <span className="font-semibold text-stone-800 dark:text-slate-200">{candidateName}</span> ({recipient || 'Chưa có email'})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Template Selector */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300">
                Chọn mẫu Email (Template)
              </label>
              {loadingTemplates && (
                <span className="text-[11px] text-emerald-600 animate-pulse">
                  Đang tải mẫu...
                </span>
              )}
            </div>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer"
            >
              <option value="DEFAULT_OFFER">
                ★ Mẫu thư Offer chuẩn (Hệ thống đề xuất)
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.is_default ? '(Mặc định)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Email Recipient */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
              Địa chỉ email người nhận <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="candidate@example.com"
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>

          {/* Email Subject */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
              Tiêu đề email <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Tiêu đề thư mời nhận việc..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>

          {/* Email Body */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-stone-700 dark:text-slate-300">
                Nội dung email (hỗ trợ HTML) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-stone-400">
                Có thể chỉnh sửa trực tiếp trước khi gửi
              </span>
            </div>
            <textarea
              rows={8}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white p-3.5 text-xs text-stone-800 font-mono placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 leading-relaxed"
            />
          </div>

          {/* Offer Info Pill preview */}
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300 space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <span>💼</span> Thông tin Offer đính kèm thư:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
              <div><strong>Lương:</strong> {offerDetails.salary || 'Chưa thiết lập'}</div>
              <div><strong>Bắt đầu:</strong> {offerDetails.startDate || 'Chưa thiết lập'}</div>
              <div><strong>Hạn phản hồi:</strong> {offerDetails.deadline || 'Chưa thiết lập'}</div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-stone-100 px-6 py-4 dark:border-slate-800 bg-stone-50/50 dark:bg-slate-800/30">
          <p className="text-[11px] text-stone-500 dark:text-slate-400 flex items-center gap-1">
            <span>⚡</span> Email sẽ được gửi trực tiếp qua dịch vụ Gmail của công ty
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent" />
                  <span>Đang gửi thư...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Gửi thư Offer</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
