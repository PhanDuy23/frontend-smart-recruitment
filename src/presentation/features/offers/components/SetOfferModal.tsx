import { useState, useEffect, useMemo, useRef, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { useRepository } from '@/di/RepositoriesProvider'
import {
  extractSalaryNumeric,
  isOfferTerminal,
  type OfferRecord,
  type OfferRecordStatus,
} from '../helpers'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import {
  KNOWN_TEMPLATE_VARIABLES,
  textToDom,
  interpolateVariables,
  formatMissingVariablesError,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'
import { OfferInfoTab } from './offer/OfferInfoTab'
import { OfferEmailTab } from './offer/OfferEmailTab'

export interface SetOfferModalProps {
  isOpen: boolean
  onClose: () => void
  cv: CVDetail | null
  offer?: OfferRecord | null
  initialTab?: 'info' | 'email'
  onSaved?: (savedOffer: OfferRecord) => void
  onEmailSent?: () => void
}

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

export const SetOfferModal: FC<SetOfferModalProps> = ({
  isOpen,
  onClose,
  cv,
  offer = null,
  initialTab = 'info',
  onSaved,
  onEmailSent,
}) => {
  const {
    offerRepository,
    emailTemplateRepository,
    interviewInvitationRepository,
  } = useRepository()

  const [activeTab, setActiveTab] = useState<'info' | 'email'>('info')
  const [currentOffer, setCurrentOffer] = useState<OfferRecord | null>(offer)

  // Form State (Tab 1: Thông tin Offer)
  const [salary, setSalary] = useState('')
  const [salaryCurrency, setSalaryCurrency] = useState('VND')
  const [startDate, setStartDate] = useState('')
  const [deadline, setDeadline] = useState('')
  const [workLocation, setWorkLocation] = useState('')
  const [contractType, setContractType] = useState('')
  const [probationPeriod, setProbationPeriod] = useState('')
  const [status, setStatus] = useState<OfferRecordStatus>('OFFER_SET')
  const [note, setNote] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Email State (Tab 2: Soạn mail)
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] =
    useState<string>('DEFAULT_OFFER')
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isSendingEmail, setIsSendingEmail] = useState(false)
  const [emailViewMode, setEmailViewMode] = useState<'edit' | 'preview'>('edit')
  const editorRef = useRef<HTMLDivElement>(null)
  const [backendVariables, setBackendVariables] = useState<Record<string, string>>({})

  // Initialize data on open
  useEffect(() => {
    if (isOpen && cv) {
      setActiveTab(initialTab)
      setCurrentOffer(offer)
      setSalary(offer?.salary_amount || '')
      setSalaryCurrency(offer?.salary_currency || 'VND')
      setStartDate(offer?.start_date || '')
      setDeadline(offer?.deadline || '')
      setWorkLocation(offer?.work_location || '')
      setContractType(offer?.contract_type || '')
      setProbationPeriod(offer?.probation_period || '')
      setStatus(
        offer?.status && offer.status !== 'PENDING_OFFER'
          ? offer.status
          : 'OFFER_SET',
      )
      setNote(offer?.note || '')
      setRejectionReason(offer?.rejection_reason || '')

      setRecipient(cv.candidate?.email || '')

      // Load active email templates
      setLoadingTemplates(true)
      emailTemplateRepository
        .list({ page: 1, page_size: 50, include_inactive: false })
        .then((res) => {
          setTemplates(res.items || [])
        })
        .catch(() => {
          // non-fatal
        })
        .finally(() => {
          setLoadingTemplates(false)
        })
    }
  }, [isOpen, cv, offer, initialTab, emailTemplateRepository])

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
    const salaryVal = salary || 'Theo thỏa thuận'
    const startVal = startDate || 'Theo thỏa thuận khi nhận việc'
    const deadlineVal = deadline || 'Sớm nhất có thể'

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
  }, [cv, recipient, salary, startDate, deadline, backendVariables])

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

    if (editorRef.current && activeTab === 'email') {
      textToDom(rawBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [isOpen, cv, selectedTemplateId, templates, activeTab])

  // Sync editor DOM when switching into edit mode
  useEffect(() => {
    if (activeTab === 'email' && emailViewMode === 'edit' && editorRef.current) {
      textToDom(body, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [activeTab, emailViewMode])

  if (!isOpen || !cv) return null

  const terminal = isOfferTerminal(currentOffer?.status)
  const currentStatus: OfferRecordStatus = currentOffer?.status ?? 'PENDING_OFFER'

  // Allowed next status options strictly matching backend state machine
  const availableStatusOptions: Array<{
    value: OfferRecordStatus
    label: string
  }> = (() => {
    if (terminal) {
      return [
        {
          value: currentStatus,
          label:
            currentStatus === 'ACCEPTED'
              ? 'Ứng viên đã đồng ý nhận việc (Đã tuyển)'
              : currentStatus === 'REJECTED'
                ? 'Ứng viên từ chối Offer'
                : 'Đã hủy Offer',
        },
      ]
    }
    if (currentStatus === 'OFFER_SENT') {
      return [
        { value: 'OFFER_SENT', label: 'Đã gửi thư Offer' },
        {
          value: 'ACCEPTED',
          label: 'Ứng viên đồng ý nhận việc (Chuyển sang Đã tuyển)',
        },
        { value: 'REJECTED', label: 'Ứng viên từ chối Offer' },
        { value: 'CANCELLED', label: 'Hủy Offer' },
      ]
    }
    return [
      { value: 'OFFER_SET', label: 'Đã thiết lập Offer (Chờ gửi mail)' },
      { value: 'OFFER_SENT', label: 'Đánh dấu đã gửi thư Offer' },
      { value: 'CANCELLED', label: 'Hủy Offer' },
    ]
  })()

  // Tab 1 Submit: Save offer via POST / PUT + optional PATCH /status
  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (terminal) return
    if (!salary.trim()) {
      toast.error('Vui lòng nhập mức thu nhập / lương đề xuất.')
      return
    }
    if (status === 'REJECTED' && !rejectionReason.trim()) {
      toast.error('Vui lòng nhập lý do ứng viên từ chối Offer.')
      return
    }

    const baseFields = {
      salary_amount: salary.trim(),
      salary_numeric: extractSalaryNumeric(salary),
      salary_currency: salaryCurrency.trim() || 'VND',
      start_date: startDate.trim() || null,
      deadline: deadline.trim() || null,
      work_location: workLocation.trim() || null,
      contract_type: contractType.trim() || null,
      probation_period: probationPeriod.trim() || null,
      note: note.trim() || null,
    }

    setIsSubmitting(true)
    try {
      let savedOffer: OfferRecord
      if (!currentOffer) {
        savedOffer = await offerRepository.createOffer({
          cv_id: cv.id,
          ...baseFields,
        })
      } else {
        savedOffer = await offerRepository.updateOffer(
          currentOffer.id,
          baseFields,
        )
      }

      if (status !== savedOffer.status) {
        savedOffer = await offerRepository.updateOfferStatus(savedOffer.id, {
          status,
          ...(status === 'REJECTED'
            ? { rejection_reason: rejectionReason.trim() }
            : {}),
        })
      }

      setCurrentOffer(savedOffer)
      onSaved?.(savedOffer)

      if (savedOffer.status === 'ACCEPTED') {
        toast.success(
          'Đã xác nhận ứng viên nhận việc — trạng thái CV đã chuyển sang Đã tuyển!',
        )
        onEmailSent?.()
        onClose()
      } else if (isOfferTerminal(savedOffer.status)) {
        toast.success('Đã cập nhật trạng thái Offer thành công.')
        onEmailSent?.()
        onClose()
      } else {
        toast.success('Đã lưu thông tin Offer thành công.')
        if (savedOffer.status === 'OFFER_SET') {
          setActiveTab('email')
        }
      }
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể lưu thông tin Offer.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // Tab 2 Submit: Send Offer Email & mark offer as OFFER_SENT
  const handleSendEmail = async () => {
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

    setIsSendingEmail(true)
    try {
      // 1. Gửi thư qua API (đã được thay thế toàn bộ dữ liệu thực tế)
      await interviewInvitationRepository.send(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient,
        subject: finalSubject,
        body: finalBody,
      })

      // 2. Đảm bảo Offer tồn tại trong DB và chuyển trạng thái sang OFFER_SENT
      let targetOffer = currentOffer
      if (!targetOffer) {
        targetOffer = await offerRepository.createOffer({
          cv_id: cv.id,
          salary_amount: salary.trim() || null,
          salary_numeric: extractSalaryNumeric(salary),
          salary_currency: salaryCurrency.trim() || 'VND',
          start_date: startDate.trim() || null,
          deadline: deadline.trim() || null,
          work_location: workLocation.trim() || null,
          contract_type: contractType.trim() || null,
          probation_period: probationPeriod.trim() || null,
          note: note.trim() || null,
        })
      }

      if (
        targetOffer.status !== 'OFFER_SENT' &&
        !isOfferTerminal(targetOffer.status)
      ) {
        targetOffer = await offerRepository.updateOfferStatus(targetOffer.id, {
          status: 'OFFER_SENT',
        })
      }

      setCurrentOffer(targetOffer)
      toast.success(
        `Đã gửi thư mời nhận việc (Offer) tới ứng viên thành công!`,
      )
      onSaved?.(targetOffer)
      onEmailSent?.()
      onClose()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể gửi thư mời nhận việc.'),
      )
    } finally {
      setIsSendingEmail(false)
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-[#222E42] dark:bg-[#131926]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Không icon, không tên ứng viên */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4 dark:border-slate-800">
          <h3 className="text-sm font-bold text-stone-900 dark:text-white">
            Thiết lập Offer nhận việc
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex border-b border-stone-200 dark:border-slate-800 px-6 bg-stone-50/50 dark:bg-[#0E1522]/50">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'info'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Thông tin Offer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'email'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Soạn mail
          </button>
        </div>

        {/* Tab 1: Thông tin Offer */}
        {activeTab === 'info' && (
          <OfferInfoTab
            terminal={terminal}
            isSubmitting={isSubmitting}
            salary={salary}
            salaryCurrency={salaryCurrency}
            startDate={startDate}
            deadline={deadline}
            contractType={contractType}
            probationPeriod={probationPeriod}
            workLocation={workLocation}
            status={status}
            rejectionReason={rejectionReason}
            note={note}
            availableStatusOptions={availableStatusOptions}
            onChangeSalary={setSalary}
            onChangeSalaryCurrency={setSalaryCurrency}
            onChangeStartDate={setStartDate}
            onChangeDeadline={setDeadline}
            onChangeContractType={setContractType}
            onChangeProbationPeriod={setProbationPeriod}
            onChangeWorkLocation={setWorkLocation}
            onChangeStatus={setStatus}
            onChangeRejectionReason={setRejectionReason}
            onChangeNote={setNote}
            onClose={onClose}
            onSubmit={handleSaveOffer}
          />
        )}

        {/* Tab 2: Soạn mail */}
        {activeTab === 'email' && (
          <OfferEmailTab
            templates={templates}
            selectedTemplateId={selectedTemplateId}
            loadingTemplates={loadingTemplates}
            recipient={recipient}
            subject={subject}
            body={body}
            emailViewMode={emailViewMode}
            resolvedVariables={resolvedVariables}
            isSendingEmail={isSendingEmail}
            editorRef={editorRef}
            onChangeTemplateId={setSelectedTemplateId}
            onChangeRecipient={setRecipient}
            onChangeSubject={setSubject}
            onChangeBody={setBody}
            onChangeEmailViewMode={setEmailViewMode}
            onFillAllData={handleFillAllData}
            onClose={onClose}
            onSendEmail={handleSendEmail}
          />
        )}
      </div>
    </div>
  )
}
