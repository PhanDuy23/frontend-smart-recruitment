import { useState, useEffect, useMemo, useRef, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { useRepository } from '@/di/RepositoriesProvider'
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

export interface SendInterviewInvitationModalProps {
  isOpen: boolean
  onClose: () => void
  cv: CVDetail | null
  onSuccess?: () => void
}

const QUICK_INTERVIEW_VARIABLES = [
  { key: 'candidate_name', label: 'Tên ứng viên' },
  { key: 'interview_schedule', label: 'Thời gian PV' },
  { key: 'company_name', label: 'Tên công ty' },
  { key: 'position', label: 'Vị trí' },
  { key: 'interview_mode', label: 'Hình thức PV' },
  { key: 'interview_location', label: 'Địa điểm / Link' },
  { key: 'company_signature', label: 'Chữ ký công ty' },
]

export const SendInterviewInvitationModal: FC<SendInterviewInvitationModalProps> = ({
  isOpen,
  onClose,
  cv,
  onSuccess,
}) => {
  const { emailTemplateRepository, interviewInvitationRepository } = useRepository()
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [loadingPreview, setLoadingPreview] = useState(false)

  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [fromEmail, setFromEmail] = useState('')
  const [replyTo, setReplyTo] = useState('')

  const [backendVariables, setBackendVariables] = useState<Record<string, string>>({})
  const [emailViewMode, setEmailViewMode] = useState<'edit' | 'preview'>('edit')
  const editorRef = useRef<HTMLDivElement>(null)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDrafting, setIsDrafting] = useState(false)

  // Load templates when modal opens
  useEffect(() => {
    if (!isOpen || !cv) return
    let active = true
    setLoadingTemplates(true)
    emailTemplateRepository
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
  }, [isOpen, cv, emailTemplateRepository])

  // Fetch preview when template changes or cv changes
  useEffect(() => {
    if (!isOpen || !cv || !selectedTemplateId) return
    let active = true
    setLoadingPreview(true)
    interviewInvitationRepository
      .getPreview(cv.id, selectedTemplateId)
      .then((prev) => {
        if (!active) return
        setRecipient(prev.recipient || cv.candidate?.email || '')
        const nextSubject = prev.subject || ''
        const nextBody = prev.body || ''
        setSubject(nextSubject)
        setBody(nextBody)
        setFromEmail(prev.from_email || '')
        setReplyTo(prev.reply_to || '')

        if (prev.variables) {
          const vars: Record<string, string> = {}
          Object.entries(prev.variables).forEach(([k, v]) => {
            if (v) vars[k] = v
          })
          setBackendVariables(vars)
        }

        if (editorRef.current) {
          textToDom(nextBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
        }
      })
      .catch((err: any) => {
        if (!active) return
        const fallbackRecipient = cv.candidate?.email || ''
        setRecipient(fallbackRecipient)
        const chosen = templates.find((t) => t.id === selectedTemplateId)
        if (chosen) {
          const nextSubject = chosen.subject || ''
          const nextBody = chosen.body || ''
          setSubject(nextSubject)
          setBody(nextBody)
          if (editorRef.current) {
            textToDom(nextBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
          }
        }
        const msg = extractApiErrorMessage(
          err,
          'Không thể lấy dữ liệu mẫu xem trước.',
        )
        toast.warning(msg)
      })
      .finally(() => {
        if (active) setLoadingPreview(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, cv, selectedTemplateId, templates, interviewInvitationRepository])

  // Sync editor DOM when switching into edit mode
  useEffect(() => {
    if (emailViewMode === 'edit' && editorRef.current) {
      textToDom(body, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [emailViewMode])

  // Pre-filled dynamic variable values based on cv, candidate and company
  const resolvedVariables = useMemo<Record<string, string>>(() => {
    const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'
    const candidateEmail = recipient || cv?.candidate?.email || 'ungvien@example.com'
    const candidatePhone = cv?.candidate?.phone_number || ''
    const positionTitle = cv?.title || 'Vị trí phỏng vấn'

    let formattedSchedule = 'Sẽ thông báo chi tiết'
    if (cv?.interview_schedule) {
      const d = new Date(cv.interview_schedule)
      formattedSchedule = !isNaN(d.getTime())
        ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} — ${d.toLocaleDateString('vi-VN', {
            weekday: 'long',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })}`
        : cv.interview_schedule
    }

    const defaults = {
      candidate_phone: candidatePhone,
      interview_mode: 'Trực tuyến qua Google Meet',
      interview_location: 'Link Google Meet: https://meet.google.com/abc-defg-hij',
      company_name: backendVariables.company_name || 'Công ty TNHH Smart Recruitment',
      company_address:
        backendVariables.company_address ||
        'Tầng 8, Tòa nhà Innovation, 123 Phố Duy Tân, Cầu Giấy, Hà Nội',
      company_phone: backendVariables.company_phone || '024 1234 5678',
      company_email: backendVariables.company_email || 'tuyendung@smartrecruitment.vn',
      company_website: backendVariables.company_website || 'https://smart-recruitment.vn',
      company_signature: backendVariables.company_signature || 'Ban Tuyển dụng & Nhân sự',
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
      interview_schedule: formattedSchedule,
      interview_time: formattedSchedule,
    }
  }, [cv, recipient, backendVariables])

  if (!isOpen || !cv) return null

  const candidateName = cv.candidate?.full_name || cv.title || 'Ứng viên'

  // Insert a badge into contentEditable editor at cursor
  const handleInsertVariable = (varKey: string, label: string) => {
    if (editorRef.current) {
      editorRef.current.focus()
      const sel = window.getSelection()
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0)
        range.deleteContents()
        const badge = createBadgeElement(varKey, label)
        const space = document.createTextNode(' ')
        range.insertNode(space)
        range.insertNode(badge)
        range.setStartAfter(space)
        range.setEndAfter(space)
        sel.removeAllRanges()
        sel.addRange(range)
      } else {
        const badge = createBadgeElement(varKey, label)
        editorRef.current.appendChild(badge)
        editorRef.current.appendChild(document.createTextNode(' '))
      }
      const newText = domToText(editorRef.current)
      setBody(newText)
    } else {
      setBody((prev) => `${prev} {{${varKey}}}`)
    }
  }

  const handleQuickFillGoogleMeet = () => {
    const updated = body
      .replace(/\{\{\s*interview_mode\s*\}\}/g, 'Trực tuyến qua Google Meet')
      .replace(
        /\{\{\s*interview_location\s*\}\}/g,
        'Link Google Meet: https://meet.google.com/abc-defg-hij',
      )
    setBody(updated)
    if (editorRef.current) {
      textToDom(updated, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }

  const handleQuickFillOffice = () => {
    const updated = body
      .replace(/\{\{\s*interview_mode\s*\}\}/g, 'Phỏng vấn trực tiếp tại văn phòng')
      .replace(
        /\{\{\s*interview_location\s*\}\}/g,
        resolvedVariables.company_address ||
          'Tầng 8, Tòa nhà Innovation, 123 Phố Duy Tân, Cầu Giấy, Hà Nội',
      )
    setBody(updated)
    if (editorRef.current) {
      textToDom(updated, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }

  const handleFillAllData = () => {
    const filledBody = interpolateVariables(body, resolvedVariables)
    const filledSubject = interpolateVariables(subject, resolvedVariables)
    setBody(filledBody)
    setSubject(filledSubject)
    if (editorRef.current) {
      textToDom(filledBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
    toast.success('Đã điền thông tin thực tế vào toàn bộ biến trong thư.')
  }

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
      await interviewInvitationRepository.send(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient,
        subject: finalSubject,
        body: finalBody,
      })
      toast.success(
        `Đã đưa thư mời phỏng vấn cho "${candidateName}" vào hàng đợi gửi qua Gmail.`,
      )
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể gửi thư mời phỏng vấn.'),
      )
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
      await interviewInvitationRepository.saveDraft(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient || null,
        subject: trimmedSubject,
        body: trimmedBody,
      })
      toast.success(`Đã lưu bản nháp thư mời phỏng vấn cho "${candidateName}".`)
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Không thể lưu nháp.'))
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
        className="w-full max-w-2xl lg:max-w-3xl rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all flex flex-col my-8 animate-zoomIn max-h-[92vh]"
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

          {/* Email người nhận & Tiêu đề email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="invitation-recipient" className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                Email người nhận <span className="text-rose-500">*</span>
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

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="invitation-subject" className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Tiêu đề email <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">{subject.length}/200</span>
              </div>
              {emailViewMode === 'edit' ? (
                <div key="subject-edit">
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
                  {/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/.test(subject) && (
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-400">Thẻ biến:</span>
                      {renderTemplateBadges(subject)}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  key="subject-preview"
                  className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-950 dark:text-emerald-100"
                >
                  {interpolateVariables(subject, resolvedVariables)}
                </div>
              )}
            </div>
          </div>

          {/* Nội dung email & Chế độ xem trước */}
          <div className="flex flex-col space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Nội dung email <span className="text-rose-500">*</span>
                </label>
                {/* View Mode Toggle: Soạn thảo (Thẻ biến) vs Xem trước (Điền dữ liệu) */}
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setEmailViewMode('edit')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      emailViewMode === 'edit'
                        ? 'bg-white text-emerald-800 shadow-2xs dark:bg-slate-900 dark:text-emerald-300'
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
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
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>Xem trước (Điền dữ liệu)</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  </button>
                </div>
              </div>

              {emailViewMode === 'edit' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleQuickFillGoogleMeet}
                    className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                  >
                    + Chèn Google Meet
                  </button>
                  <span className="text-slate-300 dark:text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={handleQuickFillOffice}
                    className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                  >
                    + Chèn địa chỉ VP
                  </button>
                  <span className="text-slate-300 dark:text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={handleFillAllData}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                    title="Thay thế toàn bộ biến bằng dữ liệu thật vào khung soạn thảo"
                  >
                    + Điền sẵn dữ liệu
                  </button>
                </div>
              )}
            </div>

            {/* Mode 1: Soạn thảo với Badge trực tiếp */}
            {emailViewMode === 'edit' ? (
              <div key="email-edit-mode" className="flex flex-col space-y-2">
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
                  className="w-full min-h-[190px] max-h-[320px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 overflow-y-auto whitespace-pre-wrap font-sans"
                />
                {/* Quick Variable Insert Chips */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
                  <span className="text-[11px] font-medium text-slate-400">
                    Chèn nhanh biến:
                  </span>
                  {QUICK_INTERVIEW_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => handleInsertVariable(v.key, v.label)}
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 transition cursor-pointer"
                    >
                      + {v.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Mode 2: Xem trước thư mời đã điền đầy đủ dữ liệu */
              <div
                key="email-preview-mode"
                className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 p-4 space-y-3"
              >
                {/* Simulated Email Metadata */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-3.5 space-y-2 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        Người gửi:
                      </span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                        {resolvedVariables.company_name} &lt;
                        {fromEmail || resolvedVariables.company_email || 'recruitment@smart-recruitment.vn'}
                        &gt;
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        Xem trước email thực tế
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Người nhận:
                    </span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-100">
                      {candidateName} &lt;{recipient || 'ungvien@example.com'}&gt;
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Tiêu đề:
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {interpolateVariables(subject, resolvedVariables)}
                    </span>
                  </div>
                </div>

                {/* Simulated Email Body with Filled Variables */}
                <div className="min-h-[160px] max-h-[280px] rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-4 shadow-2xs overflow-y-auto">
                  <div className="text-xs leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap font-sans">
                    {renderFilledPreview(body, resolvedVariables)}
                  </div>
                </div>

                {/* Quick Guide in Preview */}
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>
                    * Các phần nền xanh nhạt là dữ liệu đã được tự động điền sẵn từ lịch hẹn và hồ sơ ứng viên.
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
              disabled={isSubmitting || isDrafting}
              onClick={handleSend}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white px-5 py-2 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              title="Gửi thư mời phỏng vấn ngay"
            >
              {isSubmitting ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Đang gửi...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Gửi thư mời</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SendInterviewInvitationModal
