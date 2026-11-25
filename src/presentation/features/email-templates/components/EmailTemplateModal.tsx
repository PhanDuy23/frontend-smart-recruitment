import { useState, useEffect, useRef, type FC } from 'react'
import {
  type EmailTemplate,
  type SaveEmailTemplatePayload,
  type TemplateVariable,
} from '@/domain/models/EmailTemplate'
import { emailTemplateApi } from '@/infrastructure/services/emailTemplateApi'
import { toast } from 'sonner'

export interface EmailTemplateModalProps {
  isOpen: boolean
  onClose: () => void
  template: EmailTemplate | null
  onSuccess: () => void
}

export const EmailTemplateModal: FC<EmailTemplateModalProps> = ({
  isOpen,
  onClose,
  template,
  onSuccess,
}) => {
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [variables, setVariables] = useState<TemplateVariable[]>([])
  const [loadingVars, setLoadingVars] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Track which input is active for variable insertion
  const [focusedField, setFocusedField] = useState<'subject' | 'body'>('body')
  const subjectInputRef = useRef<HTMLInputElement>(null)
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null)

  // Load variables when modal opens
  useEffect(() => {
    if (!isOpen) return
    let active = true
    setLoadingVars(true)
    emailTemplateApi
      .getVariables()
      .then((vars) => {
        if (active) setVariables(vars)
      })
      .catch(() => {
        // Fallback default variables if API fails
        if (active) {
          setVariables([
            { key: 'candidate_name', label: 'Tên ứng viên', placeholder: '{{candidate_name}}' },
            { key: 'position', label: 'Vị trí ứng tuyển', placeholder: '{{position}}' },
            { key: 'interview_schedule', label: 'Thời gian PV', placeholder: '{{interview_schedule}}' },
            { key: 'interview_mode', label: 'Hình thức PV', placeholder: '{{interview_mode}}' },
            { key: 'interview_location', label: 'Địa điểm / Link', placeholder: '{{interview_location}}' },
            { key: 'company_name', label: 'Tên công ty', placeholder: '{{company_name}}' },
            { key: 'hr_name', label: 'Tên HR', placeholder: '{{hr_name}}' },
            { key: 'company_signature', label: 'Chữ ký công ty', placeholder: '{{company_signature}}' },
          ])
        }
      })
      .finally(() => {
        if (active) setLoadingVars(false)
      })

    return () => {
      active = false
    }
  }, [isOpen])

  // Populate form if editing
  useEffect(() => {
    if (template) {
      setName(template.name || '')
      setSubject(template.subject || '')
      setBody(template.body || '')
      setIsActive(template.is_active ?? true)
    } else {
      setName('')
      setSubject('Thư mời phỏng vấn — {{position}} | {{company_name}}')
      setBody(
        `Chào {{candidate_name}},\n\nCảm ơn bạn đã ứng tuyển vị trí {{position}} tại {{company_name}}. Chúng tôi trân trọng thông báo bạn đã vượt qua vòng hồ sơ và kính mời bạn tham dự phỏng vấn.\n\nThông tin lịch phỏng vấn:\n- Thời gian: {{interview_schedule}}\n- Hình thức: {{interview_mode}}\n- Địa điểm / Link họp: {{interview_location}}\n\nNếu có bất kỳ thắc mắc hoặc cần điều chỉnh lịch, bạn vui lòng phản hồi email này.\n\nTrân trọng,\n{{hr_name}}\nEmail: {{hr_email}}\n{{company_signature}}`,
      )
      setIsActive(true)
    }
  }, [template, isOpen])

  if (!isOpen) return null

  const insertVariable = (variableKey: string) => {
    const token = `{{${variableKey}}}`
    if (focusedField === 'subject') {
      const input = subjectInputRef.current
      if (!input) {
        setSubject((prev) => prev + token)
        return
      }
      const start = input.selectionStart ?? input.value.length
      const end = input.selectionEnd ?? input.value.length
      const nextVal = input.value.slice(0, start) + token + input.value.slice(end)
      setSubject(nextVal)
      setTimeout(() => {
        input.focus()
        input.setSelectionRange(start + token.length, start + token.length)
      }, 0)
    } else {
      const textarea = bodyTextareaRef.current
      if (!textarea) {
        setBody((prev) => prev + token)
        return
      }
      const start = textarea.selectionStart ?? textarea.value.length
      const end = textarea.selectionEnd ?? textarea.value.length
      const nextVal = textarea.value.slice(0, start) + token + textarea.value.slice(end)
      setBody(nextVal)
      setTimeout(() => {
        textarea.focus()
        textarea.setSelectionRange(start + token.length, start + token.length)
      }, 0)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedSubject = subject.trim()
    const trimmedBody = body.trim()

    if (!trimmedName) {
      toast.error('Vui lòng nhập tên mẫu template.')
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

    const payload: SaveEmailTemplatePayload = {
      name: trimmedName,
      kind: 'INTERVIEW_INVITATION',
      subject: trimmedSubject,
      body: trimmedBody,
      is_active: isActive,
    }

    setIsSubmitting(true)
    try {
      if (template) {
        await emailTemplateApi.update(template.id, payload)
        toast.success(`Đã cập nhật mẫu email "${trimmedName}".`)
      } else {
        await emailTemplateApi.create(payload)
        toast.success(`Đã tạo mẫu email mới "${trimmedName}".`)
      }
      onSuccess()
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể lưu mẫu email.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn overflow-y-auto"
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all flex flex-col my-8 animate-zoomIn max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {template ? 'Chỉnh sửa mẫu email' : 'Tạo mẫu email mới'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mẫu thư mời phỏng vấn tự động điền thông tin ứng viên
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-1 space-y-4">
          {/* Tên mẫu */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="template-name"
                className="block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                Tên mẫu template <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">{name.length}/120</span>
            </div>
            <input
              id="template-name"
              type="text"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Thư mời phỏng vấn kỹ thuật (Tiêu chuẩn)"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] py-2 px-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition"
              required
            />
          </div>

          {/* Panel Biến có sẵn */}
          <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <span>⚡</span> Bấm để chèn biến vào{' '}
                <span className="underline font-extrabold">
                  {focusedField === 'subject' ? 'Tiêu đề' : 'Nội dung'}
                </span>
                :
              </span>
              <span className="text-[11px] text-slate-400">
                (Đang chọn: {focusedField === 'subject' ? 'Tiêu đề' : 'Nội dung'})
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {loadingVars ? (
                <span className="text-xs text-slate-400">Đang tải danh mục biến...</span>
              ) : (
                variables.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => insertVariable(v.key)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#1E2638] text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 hover:border-emerald-400 transition cursor-pointer shadow-2xs active:scale-95"
                    title={`Chèn biến: ${v.placeholder}`}
                  >
                    <span>+</span>
                    <span>{v.label}</span>
                    <code className="text-[10px] text-slate-400 dark:text-slate-500">
                      {`{{${v.key}}}`}
                    </code>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Tiêu đề email */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="template-subject"
                className="block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                Tiêu đề email <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">{subject.length}/200</span>
            </div>
            <input
              id="template-subject"
              ref={subjectInputRef}
              type="text"
              maxLength={200}
              value={subject}
              onFocus={() => setFocusedField('subject')}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="VD: [{{company_name}}] Thư mời phỏng vấn vị trí {{position}}"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] py-2 px-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition font-mono"
              required
            />
          </div>

          {/* Nội dung email */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="template-body"
                className="block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                Nội dung email <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {body.length.toLocaleString()}/20,000
              </span>
            </div>
            <textarea
              id="template-body"
              ref={bodyTextareaRef}
              rows={11}
              maxLength={20000}
              value={body}
              onFocus={() => setFocusedField('body')}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Soạn nội dung thư mời và chèn các biến động..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A2234] p-3 text-xs font-normal text-slate-900 dark:text-slate-100 shadow-xs focus:border-emerald-600 dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition font-sans leading-relaxed"
              required
            />
          </div>

          {/* Toggle Kích hoạt */}
          <div className="flex items-center gap-2 pt-1">
            <input
              id="template-is-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
            />
            <label
              htmlFor="template-is-active"
              className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Kích hoạt mẫu này (hiển thị khi chọn gửi thư mời phỏng vấn)
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 pt-4 mt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white px-5 py-2 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting && (
              <svg className="w-3.5 h-3.5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            )}
            {template ? 'Cập nhật mẫu' : 'Tạo mẫu mới'}
          </button>
        </div>
      </div>
    </div>
  )
}
export default EmailTemplateModal
