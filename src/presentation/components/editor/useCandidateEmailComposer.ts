// Hook dùng chung quản lý mẫu email, biến preview, soạn thảo và validate thư gửi ứng viên.
import { useEffect, useMemo, useRef, useState } from 'react'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import {
  KNOWN_TEMPLATE_VARIABLES,
  formatMissingVariablesError,
  insertVariableBadgeIntoEditor,
  interpolateVariables,
  textToDom,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export interface UseCandidateEmailComposerOptions {
  isOpen: boolean
  isEmailTabActive: boolean
  enabled: boolean
  cvId?: string | null
  initialRecipient?: string
  defaultTemplateOptionId?: string
  templateKind?: string
  defaultSubject: string
  defaultBody: string
  extraVariables: Record<string, string>
  defaultCompanyAddress?: string
  defaultHrName?: string
  sendErrorFallback: string
  onSendSuccess: () => Promise<void> | void
}

export function useCandidateEmailComposer({
  isOpen,
  isEmailTabActive,
  enabled,
  cvId,
  initialRecipient = '',
  defaultTemplateOptionId,
  templateKind,
  defaultSubject,
  defaultBody,
  extraVariables,
  defaultCompanyAddress = 'Trụ sở chính của công ty',
  defaultHrName = 'Bộ phận Tuyển dụng',
  sendErrorFallback,
  onSendSuccess,
}: UseCandidateEmailComposerOptions) {
  const { emailTemplateRepository, interviewInvitationRepository } =
    useRepository()

  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    defaultTemplateOptionId ?? '',
  )
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isSendingEmail, setIsSendingEmail] = useState(false)
  const [emailViewMode, setEmailViewMode] = useState<'edit' | 'preview'>('edit')
  const [backendVariables, setBackendVariables] = useState<
    Record<string, string>
  >({})
  const editorRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef(body)
  const recipientRef = useRef(recipient)
  const lastInitKeyRef = useRef<string | null>(null)

  bodyRef.current = body
  recipientRef.current = recipient

  // Load templates & reset recipient once per open/CV
  useEffect(() => {
    if (!isOpen || !cvId) {
      lastInitKeyRef.current = null
      return
    }
    const initKey = `${cvId}:${enabled}`
    if (lastInitKeyRef.current === initKey) return
    lastInitKeyRef.current = initKey

    setRecipient(initialRecipient)
    if (defaultTemplateOptionId) {
      setSelectedTemplateId(defaultTemplateOptionId)
    }

    if (!enabled) {
      setTemplates([])
      setLoadingTemplates(false)
      return
    }

    setLoadingTemplates(true)
    emailTemplateRepository
      .list({ page: 1, page_size: 50, include_inactive: false })
      .then((res) => {
        const rawList = res.items || []
        const list = templateKind
          ? rawList.filter(
              (t) =>
                String(t.kind || '').toUpperCase() ===
                templateKind.toUpperCase(),
            )
          : rawList
        setTemplates(list)
        if (!defaultTemplateOptionId) {
          const def = list.find((t) => t.is_default) || list[0]
          if (def) setSelectedTemplateId(def.id)
        }
      })
      .catch(() => {
        // non-fatal
      })
      .finally(() => setLoadingTemplates(false))
  }, [
    isOpen,
    cvId,
    enabled,
    initialRecipient,
    defaultTemplateOptionId,
    templateKind,
    emailTemplateRepository,
  ])

  // Fetch preview variables from backend
  useEffect(() => {
    if (!isOpen || !cvId || !enabled) return
    let active = true
    const templateId =
      selectedTemplateId && selectedTemplateId !== defaultTemplateOptionId
        ? selectedTemplateId
        : undefined

    interviewInvitationRepository
      .getPreview(cvId, templateId)
      .then((prev) => {
        if (!active || !prev) return
        const vars: Record<string, string> = {}
        if (prev.variables) {
          Object.entries(prev.variables).forEach(([k, v]) => {
            if (v) vars[k] = v
          })
        }
        setBackendVariables(vars)
        if (prev.recipient && !recipientRef.current) {
          setRecipient(prev.recipient)
        }
      })
      .catch(() => {
        // non-fatal fallback
      })

    return () => {
      active = false
    }
  }, [
    isOpen,
    cvId,
    enabled,
    selectedTemplateId,
    defaultTemplateOptionId,
    interviewInvitationRepository,
  ])

  const resolvedVariables = useMemo<Record<string, string>>(
    () => ({
      company_name:
        backendVariables.company_name || 'Công ty TNHH Smart Recruitment',
      company_address:
        backendVariables.company_address || defaultCompanyAddress,
      company_phone: backendVariables.company_phone || '024 1234 5678',
      company_email:
        backendVariables.company_email || 'tuyendung@smartrecruitment.vn',
      company_website:
        backendVariables.company_website || 'https://smart-recruitment.vn',
      company_signature:
        backendVariables.company_signature || 'Ban Tuyển dụng & Nhân sự',
      hr_name: backendVariables.hr_name || defaultHrName,
      hr_email: backendVariables.hr_email || '',
      hr_phone: backendVariables.hr_phone || '',
      ...backendVariables,
      ...extraVariables,
      candidate_email:
        recipient || extraVariables.candidate_email || 'ungvien@example.com',
    }),
    [backendVariables, defaultCompanyAddress, defaultHrName, extraVariables, recipient],
  )

  // Populate subject & body when template changes
  useEffect(() => {
    if (!isOpen || !cvId) return
    let rawSubject = defaultSubject
    let rawBody = defaultBody

    if (selectedTemplateId && selectedTemplateId !== defaultTemplateOptionId) {
      const chosen = templates.find((t) => t.id === selectedTemplateId)
      if (chosen) {
        rawSubject = chosen.subject || rawSubject
        rawBody = chosen.body || rawBody
      }
    }

    setSubject(rawSubject)
    setBody(rawBody)

    if (editorRef.current && isEmailTabActive) {
      textToDom(rawBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [
    isOpen,
    cvId,
    selectedTemplateId,
    defaultTemplateOptionId,
    templates,
    isEmailTabActive,
    defaultSubject,
    defaultBody,
  ])

  // Sync editor DOM when entering edit mode
  useEffect(() => {
    if (isEmailTabActive && emailViewMode === 'edit' && editorRef.current) {
      textToDom(bodyRef.current, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [isEmailTabActive, emailViewMode])

  const replaceBody = (nextBody: string) => {
    setBody(nextBody)
    if (editorRef.current) {
      textToDom(nextBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }

  const handleFillAllData = () => {
    setSubject(interpolateVariables(subject, resolvedVariables))
    replaceBody(interpolateVariables(body, resolvedVariables))
    toast.success('Đã điền dữ liệu thực tế vào tất cả biến!')
  }

  const handleInsertVariable = (variableKey: string, label: string) => {
    const updated = insertVariableBadgeIntoEditor(
      editorRef.current,
      variableKey,
      label,
    )
    if (updated !== null) {
      setBody(updated)
    } else {
      setBody((prev) => prev + `{{${variableKey}}}`)
    }
  }

  const sendEmailInternal = async (
    options?: { skipOnSuccess?: boolean },
  ): Promise<boolean> => {
    if (!cvId) return false
    const trimmedRecipient = recipient.trim()
    const finalSubject = interpolateVariables(subject, resolvedVariables).trim()
    const finalBody = interpolateVariables(body, resolvedVariables).trim()

    if (!trimmedRecipient) {
      toast.error('Thiếu địa chỉ email người nhận. Vui lòng bổ sung ở tab Soạn thư mời.')
      return false
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedRecipient)) {
      toast.error('Email người nhận không hợp lệ. Vui lòng kiểm tra ở tab Soạn thư mời.')
      return false
    }
    if (!finalSubject) {
      toast.error('Thiếu tiêu đề email. Vui lòng kiểm tra ở tab Soạn thư mời.')
      return false
    }
    if (!finalBody) {
      toast.error('Thiếu nội dung email. Vui lòng kiểm tra ở tab Soạn thư mời.')
      return false
    }

    const missingVarError = formatMissingVariablesError(finalSubject, finalBody)
    if (missingVarError) {
      toast.error(missingVarError)
      return false
    }

    setIsSendingEmail(true)
    try {
      await interviewInvitationRepository.send(cvId, {
        idempotency_key: createIdempotencyKey(),
        recipient: trimmedRecipient,
        subject: finalSubject,
        body: finalBody,
      })
      if (!options?.skipOnSuccess) {
        await onSendSuccess()
      }
      return true
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, sendErrorFallback))
      return false
    } finally {
      setIsSendingEmail(false)
    }
  }

  const handleSendEmail = async () => {
    await sendEmailInternal()
  }

  const sendEmailDirect = async (): Promise<boolean> => {
    return sendEmailInternal({ skipOnSuccess: true })
  }

  return {
    templates,
    selectedTemplateId,
    setSelectedTemplateId,
    loadingTemplates,
    recipient,
    setRecipient,
    subject,
    setSubject,
    body,
    setBody,
    emailViewMode,
    setEmailViewMode,
    editorRef,
    resolvedVariables,
    isSendingEmail,
    replaceBody,
    handleFillAllData,
    handleInsertVariable,
    handleSendEmail,
    sendEmailDirect,
  }
}
