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
import {
  KNOWN_TEMPLATE_VARIABLES,
  textToDom,
  domToText,
  interpolateVariables,
  renderFilledPreview,
  formatMissingVariablesError,
  extractApiErrorMessage,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'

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
          <form
            onSubmit={handleSaveOffer}
            className="p-6 space-y-4 max-h-[75vh] overflow-y-auto"
          >
            {terminal && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                Offer đã ở trạng thái kết thúc và không thể chỉnh sửa thêm.
              </div>
            )}

            {/* Mức lương / Thu nhập + Tiền tệ */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Mức lương / Thu nhập đề xuất <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={terminal}
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  placeholder="VD: 25,000,000 VND (Gross)"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Đơn vị tiền tệ
                </label>
                <select
                  value={salaryCurrency}
                  disabled={terminal}
                  onChange={(e) => setSalaryCurrency(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
                >
                  <option value="VND">VND</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Ngày bắt đầu làm việc */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Ngày bắt đầu làm việc (Start date)
                </label>
                <input
                  type="date"
                  disabled={terminal}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
                />
              </div>

              {/* Hạn phản hồi Offer */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Hạn chót phản hồi (Deadline)
                </label>
                <input
                  type="date"
                  disabled={terminal}
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Loại hợp đồng
                </label>
                <select
                  value={contractType}
                  disabled={terminal}
                  onChange={(e) => setContractType(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
                >
                  <option value="">Chọn loại hợp đồng...</option>
                  <option value="Chính thức">Chính thức</option>
                  <option value="Thử việc">Thử việc</option>
                  <option value="Thời vụ">Thời vụ</option>
                  <option value="Hợp đồng dịch vụ">Hợp đồng dịch vụ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Chế độ thử việc
                </label>
                <input
                  type="text"
                  disabled={terminal}
                  value={probationPeriod}
                  onChange={(e) => setProbationPeriod(e.target.value)}
                  placeholder="VD: 2 tháng, 85% lương"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Địa điểm làm việc
              </label>
              <input
                type="text"
                disabled={terminal}
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                placeholder="VD: Tòa nhà Lotte, Cầu Giấy, Hà Nội"
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
              />
            </div>

            {/* Trạng thái Offer */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Trạng thái Offer
              </label>
              <select
                value={status}
                disabled={terminal}
                onChange={(e) => setStatus(e.target.value as OfferRecordStatus)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
              >
                {availableStatusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {status === 'REJECTED' && (
              <div>
                <label className="block text-xs font-semibold text-rose-700 dark:text-rose-300 mb-1">
                  Lý do ứng viên từ chối Offer <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  disabled={terminal}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="VD: Ứng viên nhận được đề nghị khác phù hợp hơn..."
                  className="w-full rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#182234] px-3.5 py-2 text-xs text-stone-800 dark:text-slate-100 placeholder-stone-400 focus:border-rose-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            )}

            {/* Ghi chú thêm */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Ghi chú nội bộ
              </label>
              <textarea
                rows={3}
                disabled={terminal}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Phụ cấp ăn trưa 1tr/tháng, review lương 2 lần/năm..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                {terminal ? 'Đóng' : 'Hủy'}
              </button>
              {!terminal && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Lưu'}
                </button>
              )}
            </div>
          </form>
        )}

        {/* Tab 2: Soạn mail */}
        {activeTab === 'email' && (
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
                </div>
              )}
            </div>

            {/* Footer Actions for Tab 2 */}
            <div className="flex items-center justify-end border-t border-stone-100 px-0 pt-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSendingEmail}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleSendEmail}
                  disabled={isSendingEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                >
                  {isSendingEmail ? (
                    <>
                      <div className="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent" />
                      <span>Đang gửi thư...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                        />
                      </svg>
                      <span>Gửi thư Offer</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
