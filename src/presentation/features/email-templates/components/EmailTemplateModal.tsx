import { useState, useEffect, useRef, type FC } from 'react'
import {
  type EmailTemplate,
  type SaveEmailTemplatePayload,
  type TemplateVariable,
} from '@/domain/models/EmailTemplate'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

export interface EmailTemplateModalProps {
  isOpen: boolean
  onClose: () => void
  template: EmailTemplate | null
  onSuccess: () => void
}

function DragGripIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="8" cy="6" r="2" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="16" cy="12" r="2" />
      <circle cx="8" cy="18" r="2" />
      <circle cx="16" cy="18" r="2" />
    </svg>
  )
}

function createBadgeElement(key: string, label: string): HTMLSpanElement {
  const span = document.createElement('span')
  span.contentEditable = 'false'
  span.setAttribute('data-template-var', key)
  span.className =
    'inline-flex items-center mx-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/80 align-baseline select-none cursor-default'
  span.textContent = label
  return span
}

function textToDom(text: string, variables: TemplateVariable[], container: HTMLElement) {
  container.innerHTML = ''
  if (!text) return

  const varMap = new Map(variables.map((v) => [v.key, v.label]))
  const lines = text.split('\n')

  lines.forEach((line, index) => {
    if (index > 0) {
      container.appendChild(document.createElement('br'))
    }
    if (!line) return

    const parts = line.split(/(\{\{[a-zA-Z0-9_-]+\}\})/g)
    parts.forEach((part) => {
      const match = part.match(/^\{\{([a-zA-Z0-9_-]+)\}\}$/)
      if (match) {
        const key = match[1]
        const label = varMap.get(key) || key
        container.appendChild(createBadgeElement(key, label))
      } else if (part) {
        container.appendChild(document.createTextNode(part))
      }
    })
  })
}

function domToText(container: HTMLElement): string {
  let result = ''

  function traverse(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      result += node.textContent || ''
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      if (el.hasAttribute('data-template-var')) {
        const key = el.getAttribute('data-template-var')
        result += `{{${key}}}`
      } else if (el.tagName === 'BR') {
        result += '\n'
      } else if (el.tagName === 'DIV' || el.tagName === 'P') {
        if (result.length > 0 && !result.endsWith('\n')) {
          result += '\n'
        }
        for (let i = 0; i < el.childNodes.length; i++) {
          traverse(el.childNodes[i])
        }
      } else {
        for (let i = 0; i < el.childNodes.length; i++) {
          traverse(el.childNodes[i])
        }
      }
    }
  }

  for (let i = 0; i < container.childNodes.length; i++) {
    traverse(container.childNodes[i])
  }

  return result
}

export const EmailTemplateModal: FC<EmailTemplateModalProps> = ({
  isOpen,
  onClose,
  template,
  onSuccess,
}) => {
  const { emailTemplateRepository } = useRepository()
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [variables, setVariables] = useState<TemplateVariable[]>([])
  const [loadingVars, setLoadingVars] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Drag and drop states
  const [draggedVar, setDraggedVar] = useState<string | null>(null)
  const [isDraggingOverBody, setIsDraggingOverBody] = useState(false)
  const [isDraggingOverSubject, setIsDraggingOverSubject] = useState(false)

  // Track which input is active for variable insertion
  const [focusedField, setFocusedField] = useState<'subject' | 'body'>('body')
  const subjectInputRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)

  // Load variables when modal opens
  useEffect(() => {
    if (!isOpen) return
    let active = true
    setLoadingVars(true)
    emailTemplateRepository
      .getVariables()
      .then((vars) => {
        if (active) setVariables(vars)
      })
      .catch(() => {
        if (active) {
          setVariables([
            { key: 'candidate_name', label: 'Tên ứng viên', placeholder: '{{candidate_name}}' },
            { key: 'candidate_email', label: 'Email ứng viên', placeholder: '{{candidate_email}}' },
            { key: 'candidate_phone', label: 'Điện thoại ứng viên', placeholder: '{{candidate_phone}}' },
            { key: 'position', label: 'Vị trí ứng tuyển', placeholder: '{{position}}' },
            { key: 'interview_schedule', label: 'Thời gian PV', placeholder: '{{interview_schedule}}' },
            { key: 'interview_mode', label: 'Hình thức PV', placeholder: '{{interview_mode}}' },
            { key: 'interview_location', label: 'Địa điểm / Link', placeholder: '{{interview_location}}' },
            { key: 'company_name', label: 'Tên công ty', placeholder: '{{company_name}}' },
            { key: 'hr_name', label: 'Tên HR', placeholder: '{{hr_name}}' },
            { key: 'hr_email', label: 'Email HR', placeholder: '{{hr_email}}' },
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
    if (!isOpen) return
    const initialText = template
      ? template.body || ''
      : `Chào {{candidate_name}},\n\nCảm ơn bạn đã ứng tuyển vị trí {{position}} tại {{company_name}}. Chúng tôi trân trọng thông báo bạn đã vượt qua vòng hồ sơ và kính mời bạn tham dự phỏng vấn.\n\nThông tin lịch phỏng vấn:\n- Thời gian: {{interview_schedule}}\n- Hình thức: {{interview_mode}}\n- Địa điểm / Link họp: {{interview_location}}\n\nNếu có bất kỳ thắc mắc hoặc cần điều chỉnh lịch, bạn vui lòng phản hồi email này.\n\nTrân trọng,\n{{hr_name}}\nEmail: {{hr_email}}\n{{company_signature}}`

    setName(template ? template.name || '' : '')
    setSubject(
      template
        ? template.subject || ''
        : 'Thư mời phỏng vấn — {{position}} | {{company_name}}',
    )
    setBody(initialText)
    setIsActive(template?.is_active ?? true)

    if (editorRef.current) {
      textToDom(initialText, variables, editorRef.current)
    }
  }, [template, isOpen, variables.length])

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
      const editor = editorRef.current
      if (!editor) {
        setBody((prev) => prev + token)
        return
      }

      const v = variables.find((x) => x.key === variableKey)
      const label = v ? v.label : variableKey
      const badge = createBadgeElement(variableKey, label)
      const space = document.createTextNode(' ')

      editor.focus()
      const sel = window.getSelection()
      if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).startContainer)) {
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
  }

  // Handle Drag & Drop to Subject Input
  const handleSubjectDrop = (e: React.DragEvent<HTMLInputElement>) => {
    e.preventDefault()
    setIsDraggingOverSubject(false)
    setDraggedVar(null)
    const token = e.dataTransfer.getData('text/plain')
    if (!token) return

    const input = subjectInputRef.current
    if (!input) return

    let insertIndex = input.selectionStart ?? input.value.length
    const doc = document as any
    if (typeof doc.caretRangeFromPoint === 'function') {
      const range = doc.caretRangeFromPoint(e.clientX, e.clientY)
      if (range) insertIndex = range.startOffset
    }
    insertIndex = Math.max(0, Math.min(insertIndex, input.value.length))

    const nextVal = input.value.slice(0, insertIndex) + token + input.value.slice(insertIndex)
    setSubject(nextVal)
    setFocusedField('subject')
    setTimeout(() => {
      input.focus()
      const newCursor = insertIndex + token.length
      input.setSelectionRange(newCursor, newCursor)
    }, 0)
  }

  // Handle Drag & Drop to Body ContentEditable Editor (Precise caret location)
  const handleBodyDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingOverBody(false)
    setDraggedVar(null)

    const token = e.dataTransfer.getData('text/plain')
    const varKey =
      e.dataTransfer.getData('application/x-template-var') ||
      token?.replace(/^\{\{|\}\}$/g, '')
    if (!varKey) return

    const editor = editorRef.current
    if (!editor) return

    const v = variables.find((x) => x.key === varKey)
    const label = v ? v.label : varKey
    const badge = createBadgeElement(varKey, label)
    const space = document.createTextNode(' ')

    // Exact drop position in contenteditable
    const doc = document as any
    let range: Range | null = null
    if (typeof doc.caretRangeFromPoint === 'function') {
      range = doc.caretRangeFromPoint(e.clientX, e.clientY)
    } else if (typeof doc.caretPositionFromPoint === 'function') {
      const pos = doc.caretPositionFromPoint(e.clientX, e.clientY)
      if (pos) {
        range = document.createRange()
        range.setStart(pos.offsetNode, pos.offset)
        range.collapse(true)
      }
    }

    const sel = window.getSelection()
    if (range && editor.contains(range.startContainer)) {
      range.insertNode(badge)
      range.setStartAfter(badge)
      range.insertNode(space)
      range.setStartAfter(space)
      range.collapse(true)
      sel?.removeAllRanges()
      sel?.addRange(range)
    } else {
      editor.appendChild(badge)
      editor.appendChild(space)
    }

    setBody(domToText(editor))
    setFocusedField('body')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedSubject = subject.trim()
    const trimmedBody = editorRef.current ? domToText(editorRef.current).trim() : body.trim()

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
        await emailTemplateRepository.update(template.id, payload)
        toast.success(`Đã cập nhật mẫu email "${trimmedName}".`)
      } else {
        await emailTemplateRepository.create(payload)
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
        className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all flex flex-col my-8 animate-zoomIn max-h-[90vh]"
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

        {/* Modal Main Content: Left (Danh sách biến kéo thả) + Right (Form) */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col md:flex-row gap-5 overflow-hidden min-h-0">
          {/* Cột trái: Danh sách biến dọc (Hỗ trợ Kéo & Thả) */}
          <div className="w-full md:w-64 shrink-0 flex flex-col rounded-xl border border-emerald-100/90 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/15 p-3.5 overflow-hidden">
            <div className="shrink-0 pb-2.5 border-b border-emerald-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Danh sách biến
                </h4>
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded-full">
                  {variables.length}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1">
                Kéo thả vào ô hoặc bấm để chèn:
              </p>

              {/* Toggle trường nhận biến khi click: Tiêu đề vs Nội dung */}
              <div className="flex items-center gap-1 mt-2 p-1 rounded-lg bg-emerald-100/60 dark:bg-emerald-950/60 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 pl-1 text-[10.5px]">Chèn vào:</span>
                <button
                  type="button"
                  onClick={() => {
                    setFocusedField('subject')
                    subjectInputRef.current?.focus()
                  }}
                  className={`flex-1 py-1 px-1.5 rounded-md font-bold text-center transition cursor-pointer ${
                    focusedField === 'subject'
                      ? 'bg-white dark:bg-emerald-600 text-emerald-800 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                  }`}
                >
                  Tiêu đề
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFocusedField('body')
                    editorRef.current?.focus()
                  }}
                  className={`flex-1 py-1 px-1.5 rounded-md font-bold text-center transition cursor-pointer ${
                    focusedField === 'body'
                      ? 'bg-white dark:bg-emerald-600 text-emerald-800 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                  }`}
                >
                  Nội dung
                </button>
              </div>
            </div>

            {/* Danh sách biến cuộn dọc (Có thể KÉO THẢ) */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 mt-2.5 min-h-[140px] max-h-[380px]">
              {loadingVars ? (
                <div className="text-xs text-slate-400 py-6 text-center">Đang tải biến...</div>
              ) : (
                variables.map((v) => {
                  const isBeingDragged = draggedVar === v.key

                  return (
                    <div
                      key={v.key}
                      draggable
                      onDragStart={(e) => {
                        const token = `{{${v.key}}}`
                        e.dataTransfer.setData('text/plain', token)
                        e.dataTransfer.setData('application/x-template-var', v.key)
                        e.dataTransfer.effectAllowed = 'copy'
                        setDraggedVar(v.key)
                      }}
                      onDragEnd={() => {
                        setDraggedVar(null)
                        setIsDraggingOverBody(false)
                        setIsDraggingOverSubject(false)
                      }}
                      onClick={() => insertVariable(v.key)}
                      className={`w-full flex items-center justify-between text-left px-2.5 py-2 rounded-xl text-xs bg-white dark:bg-[#1A2234] border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition group shadow-2xs cursor-grab active:cursor-grabbing select-none ${
                        isBeingDragged
                          ? 'opacity-40 scale-95 border-dashed border-emerald-500 bg-emerald-50/50'
                          : ''
                      }`}
                      title="Kéo thả vào ô nội dung/tiêu đề hoặc bấm để chèn trực tiếp"
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-1">
                        <span className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-500 transition cursor-grab">
                          <DragGripIcon />
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-slate-200 text-[11.5px] truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300">
                            {v.label}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
                            {`{{${v.key}}}`}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 flex items-center justify-center w-5 h-5 rounded-md bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition text-xs font-bold">
                        +
                      </span>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Cột phải: Form soạn thảo chính */}
          <div className="flex-1 flex flex-col space-y-3.5 overflow-y-auto pr-1 min-h-0">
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
              <div className="relative">
                <input
                  id="template-subject"
                  ref={subjectInputRef}
                  type="text"
                  maxLength={200}
                  value={subject}
                  onFocus={() => setFocusedField('subject')}
                  onChange={(e) => setSubject(e.target.value)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'copy'
                    if (!isDraggingOverSubject) setIsDraggingOverSubject(true)
                  }}
                  onDragLeave={() => setIsDraggingOverSubject(false)}
                  onDrop={handleSubjectDrop}
                  placeholder="VD: [{{company_name}}] Thư mời phỏng vấn vị trí {{position}}"
                  className={`w-full rounded-xl border bg-white dark:bg-[#1A2234] py-2 px-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs focus:outline-none transition font-mono ${
                    isDraggingOverSubject
                      ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/30'
                      : 'border-slate-300 dark:border-slate-700 focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/20'
                  }`}
                  required
                />
              </div>
            </div>

            {/* Nội dung email (Hiển thị Badge trực tiếp trong khung soạn thảo) */}
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="template-body-editor"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  Nội dung email <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  {body.length.toLocaleString()}/20,000
                </span>
              </div>

              <div
                id="template-body-editor"
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={() => {
                  if (editorRef.current) {
                    setBody(domToText(editorRef.current))
                  }
                }}
                onFocus={() => setFocusedField('body')}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'copy'
                  if (!isDraggingOverBody) setIsDraggingOverBody(true)
                }}
                onDragLeave={() => setIsDraggingOverBody(false)}
                onDrop={handleBodyDrop}
                className={`w-full flex-1 min-h-[260px] max-h-[380px] overflow-y-auto rounded-xl border bg-white dark:bg-[#1A2234] p-3 text-xs font-normal text-slate-900 dark:text-slate-100 shadow-xs focus:outline-none transition leading-relaxed whitespace-pre-wrap ${
                  isDraggingOverBody
                    ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/20 dark:bg-emerald-950/20'
                    : 'border-slate-300 dark:border-slate-700 focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/20'
                }`}
              />
            </div>

            {/* Toggle Kích hoạt */}
            <div className="flex items-center gap-2 pt-1 shrink-0">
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
