// Modal thiết lập/cập nhật offer và gửi email offer cho ứng viên.
import { useState, useEffect, useMemo, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getRolePermissions } from '@/shared/permissions'
import {
  extractSalaryNumeric,
  isOfferTerminal,
  type OfferRecord,
  type OfferRecordStatus,
} from '../helpers'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import { useCandidateEmailComposer } from '@/presentation/components/editor/useCandidateEmailComposer'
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

const DEFAULT_OFFER_SUBJECT =
  'Thư mời nhận việc (Offer Letter) — {{position}} | {{candidate_name}}'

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
  const { offerRepository } = useRepository()
  const { user } = useAuth()
  const canSendOfferEmail = getRolePermissions(user?.role).canSendCandidateEmail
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

  // Initialize data on open
  useEffect(() => {
    if (isOpen && cv) {
      setActiveTab(canSendOfferEmail ? initialTab : 'info')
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
    }
  }, [isOpen, cv, offer, initialTab, canSendOfferEmail])

  const extraOfferVariables = useMemo<Record<string, string>>(
    () => ({
      candidate_name: cv?.candidate?.full_name || cv?.title || 'Ứng viên',
      candidate_email: cv?.candidate?.email || 'ungvien@example.com',
      position: cv?.title || 'Vị trí nhận việc',
      salary: salary || 'Theo thỏa thuận',
      start_date: startDate || 'Theo thỏa thuận khi nhận việc',
      deadline: deadline || 'Sớm nhất có thể',
    }),
    [cv, salary, startDate, deadline],
  )

  const composer = useCandidateEmailComposer({
    isOpen,
    isEmailTabActive: activeTab === 'email',
    enabled: canSendOfferEmail,
    cvId: cv?.id,
    initialRecipient: cv?.candidate?.email || '',
    defaultTemplateOptionId: 'DEFAULT_OFFER',
    defaultSubject: DEFAULT_OFFER_SUBJECT,
    defaultBody: DEFAULT_OFFER_BODY,
    extraVariables: extraOfferVariables,
    sendErrorFallback: 'Không thể gửi thư mời nhận việc.',
    onSendSuccess: async () => {
      if (!cv) return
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
    },
  })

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
          if (canSendOfferEmail) {
            setActiveTab('email')
          } else {
            onEmailSent?.()
            onClose()
          }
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
          {canSendOfferEmail && (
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
          )}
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
        {canSendOfferEmail && activeTab === 'email' && (
          <OfferEmailTab
            templates={composer.templates}
            selectedTemplateId={composer.selectedTemplateId}
            loadingTemplates={composer.loadingTemplates}
            recipient={composer.recipient}
            subject={composer.subject}
            body={composer.body}
            emailViewMode={composer.emailViewMode}
            resolvedVariables={composer.resolvedVariables}
            isSendingEmail={composer.isSendingEmail}
            editorRef={composer.editorRef}
            onChangeTemplateId={composer.setSelectedTemplateId}
            onChangeRecipient={composer.setRecipient}
            onChangeSubject={composer.setSubject}
            onChangeBody={composer.setBody}
            onChangeEmailViewMode={composer.setEmailViewMode}
            onFillAllData={composer.handleFillAllData}
            onClose={onClose}
            onSendEmail={composer.handleSendEmail}
          />
        )}
      </div>
    </div>
  )
}
