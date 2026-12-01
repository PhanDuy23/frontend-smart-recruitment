import { useState, useEffect, useMemo, useRef, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { useRepository } from '@/di/RepositoriesProvider'
import { serializeOfferDetails, type OfferDetails } from '../helpers'
import { toast } from 'sonner'
import {
  renderTemplateBadges,
  KNOWN_TEMPLATE_VARIABLES,
  createBadgeElement,
  textToDom,
  domToText,
  interpolateVariables,
  renderFilledPreview,
  formatMissingVariablesError,
  extractApiErrorMessage,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'

export interface SendOfferEmailModalProps {
  isOpen: boolean
  onClose: () => void
  cv: CVDetail | null
  offerDetails: OfferDetails
  onSuccess?: () => void
}

const QUICK_OFFER_VARIABLES = [
  { key: 'candidate_name', label: 'Tên ứng viên' },
  { key: 'position', label: 'Vị trí' },
  { key: 'salary', label: 'Mức lương' },
  { key: 'start_date', label: 'Ngày nhận việc' },
  { key: 'deadline', label: 'Hạn phản hồi' },
  { key: 'company_name', label: 'Tên công ty' },
  { key: 'company_address', label: 'Địa chỉ công ty' },
  { key: 'company_signature', label: 'Chữ ký công ty' },
]

const DEFAULT_OFFER_BODY = `Kính gửi {{candidate_name}},

Ban Giám đốc và Bộ phận Nhân sự xin chúc mừng bạn đã xuất sắc vượt qua các vòng phỏng vấn cho vị trí {{position}} tại {{company_name}}.

Chúng tôi trân trọng gửi tới bạn lời mời nhận việc với các thông tin chi tiết như sau:
- Vị trí công việc: {{position}}
- Mức thu nhập / Lương đề xuất: {{salary}}
- Ngày bắt đầu làm việc: {{start_date}}
- Địa điểm làm việc: {{company_address}}

Vui lòng phản hồi xác nhận đồng ý nhận việc trước ngày {{deadline}} bằng cách phản hồi lại email này.

Nếu bạn có bất kỳ câu hỏi nào cần trao đổi thêm, xin vui lòng liên hệ trực tiếp với bộ phận nhân sự để được giải đáp.

Trân trọng,
{{company_signature}}`

export const SendOfferEmailModal: FC<SendOfferEmailModalProps> = ({
  isOpen,
  onClose,
  cv,
  offerDetails,
  onSuccess,
}) => {
  const {
    cvRepository,
    emailTemplateRepository,
    interviewInvitationRepository,
  } = useRepository()
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] =
    useState<string>('DEFAULT_OFFER')
  const [loadingTemplates, setLoadingTemplates] = useState(false)

  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [emailViewMode, setEmailViewMode] = useState<'edit' | 'preview'>('edit')
  const editorRef = useRef<HTMLDivElement>(null)
  const [backendVariables, setBackendVariables] = useState<Record<string, string>>({})

  // Load templates on open
  useEffect(() => {
    if (!isOpen || !cv) return
    let active = true
    setLoadingTemplates(true)

    setRecipient(cv.candidate?.email || '')

    emailTemplateRepository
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
  }, [isOpen, cv, emailTemplateRepository])

  // Fetch backend variables (company profile, HR details)
  useEffect(() => {
    if (!isOpen || !cv) return
    let active = true

    interviewInvitationRepository
      .getPreview(
        cv.id,
        selectedTemplateId && selectedTemplateId !== 'DEFAULT_OFFER'
          ? selectedTemplateId
          : undefined,
      )
      .then((prev) => {
        if (!active || !prev) return
        const vars: Record<string, string> = {}
        if (prev.variables) {
          Object.entries(prev.variables).forEach(([k, v]) => {
            if (v) vars[k] = v
          })
        }
        setBackendVariables(vars)
        if (prev.recipient && !recipient) {
          setRecipient(prev.recipient)
        }
      })
      .catch(() => {
        // non-fatal
      })

    return () => {
      active = false
    }
  }, [isOpen, cv, selectedTemplateId, interviewInvitationRepository])

  // Pre-filled dynamic variable values based on candidate, offer details, and company
  const resolvedVariables = useMemo<Record<string, string>>(() => {
    const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'
    const candidateEmail = recipient || cv?.candidate?.email || 'ungvien@example.com'
    const positionTitle = cv?.title || 'Vị trí nhận việc'
    const salaryVal = offerDetails.salary || 'Theo thỏa thuận'
    const startVal = offerDetails.startDate || 'Theo thỏa thuận khi nhận việc'
    const deadlineVal = offerDetails.deadline || 'Sớm nhất có thể'

    const defaults = {
      company_name: backendVariables.company_name || 'Công ty TNHH Smart Recruitment',
      company_address:
        backendVariables.company_address || 'Trụ sở chính của công ty',
      company_phone: backendVariables.company_phone || '024 1234 5678',
      company_email: backendVariables.company_email || 'tuyendung@smartrecruitment.vn',
      company_website: backendVariables.company_website || 'https://smart-recruitment.vn',
      company_signature:
        backendVariables.company_signature || 'Ban Tuyển dụng & Nhân sự',
      hr_name: backendVariables.hr_name || 'Bộ phận Tuyển dụng',
      hr_email: backendVariables.hr_email || '',
      hr_phone: backendVariables.hr_phone || '',
    }

    return {
      ...defaults,
      ...backendVariables,
      candidate_name: candidateName,
      candidate_email: candidateEmail,
      position: positionTitle,
      salary: salaryVal,
      start_date: startVal,
      deadline: deadlineVal,
    }
  }, [cv, recipient, offerDetails, backendVariables])

  // Populate subject & body based on chosen template or default
  useEffect(() => {
    if (!isOpen || !cv) return

    let rawSubject = `Thư mời nhận việc (Offer Letter) — {{position}} | {{candidate_name}}`
    let rawBody = DEFAULT_OFFER_BODY

    if (selectedTemplateId && selectedTemplateId !== 'DEFAULT_OFFER') {
      const chosen = templates.find((t) => t.id === selectedTemplateId)
      if (chosen) {
        rawSubject = chosen.subject || rawSubject
        rawBody = chosen.body || rawBody
      }
    }

    setSubject(rawSubject)
    setBody(rawBody)

    if (editorRef.current) {
      textToDom(rawBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [isOpen, cv, selectedTemplateId, templates])

  // Sync editor DOM when switching into edit mode
  useEffect(() => {
    if (isOpen && emailViewMode === 'edit' && editorRef.current) {
      textToDom(body, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [isOpen, emailViewMode])

  if (!isOpen || !cv) return null

  const handleSend = async () => {
    const trimmedRecipient = recipient.trim()
    const finalSubject = interpolateVariables(subject, resolvedVariables).trim()
    const finalBody = interpolateVariables(body, resolvedVariables).trim()

    if (!trimmedRecipient) {
      toast.error('Vui lòng nhập địa chỉ email người nhận.')
      return
    }
    if (!finalSubject) {
      toast.error('Vui lòng nhập tiêu đề email.')
      return
    }
    if (!finalBody) {
      toast.error('Vui lòng nhập nội dung email.')
      return
    }

    const missingVarError = formatMissingVariablesError(finalSubject, finalBody)
    if (missingVarError) {
      toast.error(missingVarError)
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
      // 1. Send the email via Gmail API with all variables replaced
      await interviewInvitationRepository.send(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient,
        subject: finalSubject,
        body: finalBody,
      })

      // 2. Update offer status to OFFER_SENT
      const updatedDetails: OfferDetails = {
        ...offerDetails,
        status: 'OFFER_SENT',
      }
      await cvRepository.updateCvNote(cv.id, serializeOfferDetails(updatedDetails))

      const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'
      toast.success(
        `Đã gửi thư mời nhận việc (Offer) tới ứng viên "${candidateName}" thành công!`,
      )
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể gửi thư mời nhận việc.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // Quick actions for offer email editor
  const handleFillAllData = () => {
    const filledSubject = interpolateVariables(subject, resolvedVariables)
    const filledBody = interpolateVariables(body, resolvedVariables)
    setSubject(filledSubject)
    setBody(filledBody)
    if (editorRef.current) {
      textToDom(filledBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
    toast.success('Đã điền dữ liệu thực tế vào tất cả biến!')
  }

  const handleInsertVariable = (variableKey: string, label: string) => {
    const editor = editorRef.current
    if (!editor) {
      setBody((prev) => prev + `{{${variableKey}}}`)
      return
    }

    const badge = createBadgeElement(variableKey, label)
    const space = document.createTextNode(' ')

    editor.focus()
    const sel = window.getSelection()
    if (
      sel &&
      sel.rangeCount > 0 &&
      editor.contains(sel.getRangeAt(0).startContainer)
    ) {
      const range = sel.getRangeAt(0)
      range.deleteContents()
      range.insertNode(badge)
      range.setStartAfter(badge)
      range.insertNode(space)
      range.setStartAfter(space)
      range.collapse(true)
      sel.removeAllRanges()
      sel.addRange(range)
    } else {
      editor.appendChild(badge)
      editor.appendChild(space)
    }
    setBody(domToText(editor))
  }

  const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'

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
            {emailViewMode === 'edit' ? (
              <div key="subject-edit">
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Tiêu đề thư mời nhận việc..."
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 font-mono"
                />
                {/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/.test(subject) && (
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-stone-500 dark:text-slate-400">
                    <span className="font-medium text-stone-400">Thẻ biến:</span>
                    {renderTemplateBadges(subject)}
                  </div>
                )}
              </div>
            ) : (
              <div
                key="subject-preview"
                className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/30 px-3.5 py-2 text-xs font-bold text-emerald-950 dark:text-emerald-100"
              >
                {interpolateVariables(subject, resolvedVariables)}
              </div>
            )}
          </div>

          {/* Email Body & Preview Toggle */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <label className="text-xs font-semibold text-stone-700 dark:text-slate-300">
                  Nội dung thư mời nhận việc:
                </label>
                {/* View Mode Toggle */}
                <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setEmailViewMode('edit')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      emailViewMode === 'edit'
                        ? 'bg-white text-emerald-800 shadow-2xs dark:bg-slate-900 dark:text-emerald-300'
                        : 'text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Soạn thảo (Thẻ biến)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailViewMode('preview')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      emailViewMode === 'preview'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>Xem trước (Điền dữ liệu)</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  </button>
                </div>
              </div>

              {emailViewMode === 'edit' && (
                <button
                  type="button"
                  onClick={handleFillAllData}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                  title="Thay thế toàn bộ biến bằng dữ liệu thật vào khung soạn thảo"
                >
                  + Điền sẵn dữ liệu
                </button>
              )}
            </div>

            {/* Mode 1: Soạn thảo với Badge trực tiếp */}
            {emailViewMode === 'edit' ? (
              <div key="email-edit-mode" className="space-y-2">
                <div
                  key="email-editor"
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => {
                    if (editorRef.current) {
                      setBody(domToText(editorRef.current))
                    }
                  }}
                  className="w-full min-h-[190px] max-h-[320px] rounded-xl border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 overflow-y-auto whitespace-pre-wrap font-sans"
                />
                {/* Quick Variable Insert Chips */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
                  <span className="text-[11px] font-medium text-stone-400">
                    Chèn nhanh biến:
                  </span>
                  {QUICK_OFFER_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => handleInsertVariable(v.key, v.label)}
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 border border-stone-200 hover:border-emerald-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 transition cursor-pointer"
                    >
                      + {v.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Mode 2: Xem trước thư Offer đã điền đầy đủ dữ liệu */
              <div
                key="email-preview-mode"
                className="rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50/60 dark:bg-slate-900/50 p-4 space-y-3"
              >
                {/* Simulated Email Header */}
                <div className="rounded-xl border border-stone-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-3 space-y-1.5 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-stone-600 dark:text-slate-300">
                      <span className="font-bold text-stone-700 dark:text-slate-200">
                        Người gửi:
                      </span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                        {resolvedVariables.company_name} &lt;
                        {resolvedVariables.company_email ||
                          'recruitment@smart-recruitment.vn'}
                        &gt;
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        Bản xem trước thư gửi ứng viên
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-slate-300">
                    <span className="font-bold text-stone-700 dark:text-slate-200">
                      Người nhận:
                    </span>
                    <span className="font-mono text-stone-800 dark:text-slate-100 font-semibold">
                      {resolvedVariables.candidate_name} &lt;
                      {recipient || 'Chưa có email'}&gt;
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 text-xs border-t border-stone-100 dark:border-slate-700/60 pt-1.5">
                    <span className="font-bold text-stone-700 dark:text-slate-200 shrink-0">
                      Tiêu đề:
                    </span>
                    <span className="font-bold text-stone-900 dark:text-white">
                      {interpolateVariables(subject, resolvedVariables)}
                    </span>
                  </div>
                </div>

                {/* Simulated Email Body with Filled Variables */}
                <div className="min-h-[160px] max-h-[280px] rounded-xl border border-stone-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-4 shadow-2xs overflow-y-auto">
                  <div className="text-xs leading-relaxed text-stone-800 dark:text-slate-100 whitespace-pre-wrap font-sans">
                    {renderFilledPreview(body, resolvedVariables)}
                  </div>
                </div>

                {/* Quick Guide in Preview */}
                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 pt-0.5">
                  <span>
                    * Các phần nền xanh nhạt là dữ liệu đã được tự động điền sẵn
                    từ thông tin Offer và hồ sơ.
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmailViewMode('edit')}
                    className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline cursor-pointer"
                  >
                    Chỉnh sửa lại nội dung →
                  </button>
                </div>
              </div>
            )}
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
