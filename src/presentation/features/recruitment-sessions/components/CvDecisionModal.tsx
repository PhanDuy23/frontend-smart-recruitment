import { useEffect, useState, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import {
  type PreviewEmailData,
  type ScreeningStatus,
} from '@/domain/models/CandidateEmail'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

interface CvDecisionModalProps {
  isOpen: boolean
  type: 'approve' | 'reject' | 'send_email'
  sessionId?: string
  cvs: CVDetail[]
  applicationIdMap?: Map<string, string>
  screeningResultMap?: Map<string, ScreeningStatus>
  onClose: () => void
  onSuccess: () => void
  onViewCv?: (cv: CVDetail) => void
}

function generateUUID(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export const CvDecisionModal: FC<CvDecisionModalProps> = ({
  isOpen,
  type,
  sessionId,
  cvs,
  applicationIdMap,
  screeningResultMap,
  onClose,
  onSuccess,
  onViewCv,
}) => {
  const {
    candidateEmailRepository,
    cvRepository,
    recruitmentSessionRepository,
  } = useRepository()

  // Steps: 'confirm_reject' | 'confirm_approve' | 'preview_email'
  const [step, setStep] = useState<
    'confirm_reject' | 'confirm_approve' | 'preview_email'
  >('confirm_approve')

  // Rejection note
  const [reason, setReason] = useState('')

  // Approve options
  const [sendEmailAfterApprove, setSendEmailAfterApprove] = useState(true)

  // Email Preview State
  const [previewData, setPreviewData] = useState<PreviewEmailData | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  // Email form fields
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')

  // Submitting state
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isMultiple = cvs.length > 1
  const firstCv = cvs[0]
  const applicationId =
    firstCv && applicationIdMap ? applicationIdMap.get(firstCv.id) : null
  const currentScreening =
    firstCv && screeningResultMap
      ? screeningResultMap.get(firstCv.id)
      : undefined

  // Reset or setup initial step on open
  useEffect(() => {
    if (!isOpen || cvs.length === 0) return

    setReason('')
    setPreviewData(null)
    setPreviewError(null)
    setIsSubmitting(false)

    if (type === 'reject') {
      setStep('confirm_reject')
    } else if (type === 'send_email') {
      setStep('preview_email')
      if (applicationId) {
        fetchEmailPreview(applicationId)
      }
    } else {
      // type === 'approve'
      // If already passed and has appId, allow going straight to email preview or confirm
      if (currentScreening === 'PASSED' && applicationId && !isMultiple) {
        setStep('preview_email')
        fetchEmailPreview(applicationId)
      } else {
        setStep('confirm_approve')
        setSendEmailAfterApprove(Boolean(applicationId))
      }
    }
  }, [isOpen, type, cvs, applicationId, currentScreening, isMultiple])

  const fetchEmailPreview = async (appId: string) => {
    setLoadingPreview(true)
    setPreviewError(null)
    try {
      const data = await candidateEmailRepository.previewCvPassedEmail(appId)
      setPreviewData(data)
      setRecipient(data.recipient || firstCv?.candidate?.email || '')
      setSubject(data.subject || '')
      setBody(data.body || '')
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.error?.message ||
        err?.message ||
        'Không thể tạo bản xem trước email.'
      setPreviewError(msg)
    } finally {
      setLoadingPreview(false)
    }
  }

  if (!isOpen || cvs.length === 0) return null

  const candidateName =
    firstCv?.candidate?.full_name?.trim() || firstCv?.title || 'Ứng viên'

  const acceptInSession = async (importId: string) => {
    if (!sessionId) {
      throw new Error('Không xác định được phiên tuyển dụng của CV.')
    }
    await recruitmentSessionRepository.decideCv(sessionId, importId, {
      action: 'approve',
    })
  }

  // ── Handlers ───────────────────────────────────────────────────────────────

  // 1. Confirm Reject
  const handleConfirmReject = async () => {
    setIsSubmitting(true)
    try {
      if (isMultiple) {
        let count = 0
        for (const c of cvs) {
          const appId = applicationIdMap?.get(c.id)
          if (appId) {
            await acceptInSession(appId)
            await candidateEmailRepository.decideScreening(appId, {
              result: 'REJECTED',
              note: reason.trim() || undefined,
            })
            count++
          }
          try {
            await cvRepository.updateCvStatus(c.id, 'cv_failed')
          } catch {
            // Non-fatal if CV status update fails
          }
        }
        toast.info(
          `Đã từ chối ${count > 0 ? count : cvs.length} hồ sơ ứng tuyển.${
            reason ? ` Lý do: ${reason}` : ''
          }`,
        )
      } else {
        if (applicationId) {
          await acceptInSession(applicationId)
          await candidateEmailRepository.decideScreening(applicationId, {
            result: 'REJECTED',
            note: reason.trim() || undefined,
          })
        }
        if (firstCv) {
          try {
            await cvRepository.updateCvStatus(firstCv.id, 'cv_failed')
          } catch {
            // Non-fatal if CV status update fails
          }
        }
        toast.info(
          `Đã từ chối hồ sơ ứng viên "${candidateName}".${
            reason ? ` Lý do: ${reason}` : ''
          }`,
        )
      }
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật kết quả từ chối hồ sơ.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // 2. Confirm Approve (Step 1)
  const handleConfirmApprove = async () => {
    // If user wants to send email and it's a single candidate with an appId
    if (sendEmailAfterApprove && applicationId && !isMultiple) {
      setIsSubmitting(true)
      try {
        // Intake and screening are separate states. The assigned HR accepts the
        // routed application in this session before recording the screening result.
        await acceptInSession(applicationId)
        // Step 1: Mark as PASSED in backend DB
        await candidateEmailRepository.decideScreening(applicationId, {
          result: 'PASSED',
          note: 'Phê duyệt đạt vòng CV',
        })
        if (firstCv) {
          try {
            await cvRepository.updateCvStatus(firstCv.id, 'cv_passed')
          } catch {
            // Non-fatal
          }
        }
        // Step 2: Fetch email preview and switch step
        await fetchEmailPreview(applicationId)
        setStep('preview_email')
      } catch (err: any) {
        toast.error(
          err?.response?.data?.detail ||
            err?.error?.message ||
            'Không thể phê duyệt hồ sơ ứng viên.',
        )
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    // Direct Approve without Email
    setIsSubmitting(true)
    try {
      if (isMultiple) {
        let count = 0
        for (const c of cvs) {
          const appId = applicationIdMap?.get(c.id)
          if (appId) {
            await acceptInSession(appId)
            await candidateEmailRepository.decideScreening(appId, {
              result: 'PASSED',
              note: 'Phê duyệt đạt vòng CV (duyệt hàng loạt)',
            })
            count++
          }
          try {
            await cvRepository.updateCvStatus(c.id, 'cv_passed')
          } catch {
            // Non-fatal
          }
        }
        toast.success(
          `Đã phê duyệt ${count > 0 ? count : cvs.length} hồ sơ vào danh sách tạo lịch phỏng vấn!`,
        )
      } else {
        if (applicationId) {
          await acceptInSession(applicationId)
          await candidateEmailRepository.decideScreening(applicationId, {
            result: 'PASSED',
            note: 'Phê duyệt đạt vòng CV',
          })
        }
        if (firstCv) {
          try {
            await cvRepository.updateCvStatus(firstCv.id, 'cv_passed')
          } catch {
            // Non-fatal
          }
        }
        toast.success(
          `Đã phê duyệt ứng viên "${candidateName}" vào danh sách tạo lịch phỏng vấn!`,
        )
      }
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật trạng thái phê duyệt.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // 3. Confirm Send Email (Step 2)
  const handleSendEmail = async () => {
    if (!applicationId) return
    const cleanRecipient = recipient.trim()
    const cleanSubject = subject.trim()
    const cleanBody = body.trim()

    if (!cleanRecipient || !cleanRecipient.includes('@')) {
      toast.error('Vui lòng nhập địa chỉ email người nhận hợp lệ.')
      return
    }
    if (!cleanSubject) {
      toast.error('Vui lòng nhập tiêu đề email.')
      return
    }
    if (!cleanBody) {
      toast.error('Vui lòng nhập nội dung email.')
      return
    }

    setIsSubmitting(true)
    try {
      const idempotencyKey = generateUUID()
      await candidateEmailRepository.sendCvPassedEmail(applicationId, {
        idempotency_key: idempotencyKey,
        recipient: cleanRecipient,
        subject: cleanSubject,
        body: cleanBody,
      })
      toast.success(
        `Đã đưa email mời phỏng vấn cho ứng viên "${candidateName}" vào hàng đợi gửi (QUEUED)!`,
      )
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể gửi email thông báo kết quả.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // Skip sending email after passing
  const handleSkipSendEmail = () => {
    toast.success(
      `Đã lưu kết quả phê duyệt vòng CV cho ứng viên "${candidateName}".`,
    )
    onSuccess()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className={`w-full rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all ${
          step === 'preview_email' ? 'max-w-2xl' : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── STEP: CONFIRM REJECT ── */}
        {step === 'confirm_reject' && (
          <div>
            <div className="flex items-start gap-4 mb-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>

              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isMultiple
                    ? `Từ chối ${cvs.length} hồ sơ ứng tuyển`
                    : 'Từ chối hồ sơ ứng viên'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {isMultiple
                    ? `Bạn có chắc muốn từ chối ${cvs.length} hồ sơ đã chọn? Kết quả sẽ được ghi nhận vào hệ thống sàng lọc.`
                    : `Xác nhận từ chối hồ sơ của ứng viên ${candidateName}? Hệ thống sẽ cập nhật trạng thái sàng lọc.`}
                </p>
              </div>
            </div>

            {/* Selected Candidates Summary */}
            <div className="mb-4 rounded-xl border border-slate-100 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#0E1522] p-3 max-h-36 overflow-y-auto">
              {isMultiple ? (
                <ul className="space-y-1.5 text-xs">
                  {cvs.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between py-0.5 text-slate-700 dark:text-slate-300"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose()
                          onViewCv?.(c)
                        }}
                        className="font-medium truncate max-w-[240px] text-left hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline cursor-pointer"
                        title="Bấm để xem chi tiết hồ sơ này"
                      >
                        {c.candidate?.full_name || c.title || 'Ứng viên'}
                      </button>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {c.cv_level?.name || 'Chưa phân cấp'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (firstCv) {
                          onClose()
                          onViewCv?.(firstCv)
                        }
                      }}
                      className="font-semibold text-slate-800 dark:text-slate-200 text-left hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline cursor-pointer inline-flex items-center gap-1.5"
                      title="Bấm để xem chi tiết hồ sơ này"
                    >
                      <span>{candidateName}</span>
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-normal">
                        (Xem chi tiết ↗)
                      </span>
                    </button>
                    {firstCv?.cv_level?.name && (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {firstCv.cv_level.name}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {[
                      firstCv?.candidate?.email,
                      firstCv?.candidate?.phone_number,
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Chưa cập nhật liên hệ'}
                  </div>
                </div>
              )}
            </div>

            {/* Rejection Reason */}
            <div className="mb-4">
              <label
                htmlFor="cv-decision-reject-reason"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Lý do từ chối (Tùy chọn)
              </label>
              <textarea
                id="cv-decision-reject-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Kinh nghiệm chưa đáp ứng yêu cầu, kỹ năng chuyên môn chưa phù hợp..."
                rows={3}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 dark:focus:border-rose-500 transition"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#1E2638]">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 shadow-xs transition cursor-pointer"
              >
                {isSubmitting ? (
                  'Đang xử lý...'
                ) : (
                  <>
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                    Xác nhận từ chối
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: CONFIRM APPROVE ── */}
        {step === 'confirm_approve' && (
          <div>
            <div className="flex items-start gap-4 mb-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>

              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isMultiple
                    ? `Phê duyệt ${cvs.length} hồ sơ vào phỏng vấn`
                    : 'Phê duyệt hồ sơ vào phỏng vấn'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {isMultiple
                    ? `Bạn có chắc muốn phê duyệt ${cvs.length} hồ sơ đã chọn? Các ứng viên sẽ được chuyển tiếp vào danh sách sẵn sàng tạo lịch phỏng vấn.`
                    : `Xác nhận phê duyệt hồ sơ của ứng viên ${candidateName}? Ứng viên này sẽ được ghi nhận đạt vòng hồ sơ (PASSED).`}
                </p>
              </div>
            </div>

            {/* Candidate Summary */}
            <div className="mb-4 rounded-xl border border-slate-100 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#0E1522] p-3 max-h-36 overflow-y-auto">
              {isMultiple ? (
                <ul className="space-y-1.5 text-xs">
                  {cvs.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between py-0.5 text-slate-700 dark:text-slate-300"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose()
                          onViewCv?.(c)
                        }}
                        className="font-medium truncate max-w-[240px] text-left hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline cursor-pointer"
                        title="Bấm để xem chi tiết hồ sơ này"
                      >
                        {c.candidate?.full_name || c.title || 'Ứng viên'}
                      </button>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {c.cv_level?.name || 'Chưa phân cấp'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (firstCv) {
                          onClose()
                          onViewCv?.(firstCv)
                        }
                      }}
                      className="font-semibold text-slate-800 dark:text-slate-200 text-left hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline cursor-pointer inline-flex items-center gap-1.5"
                      title="Bấm để xem chi tiết hồ sơ này"
                    >
                      <span>{candidateName}</span>
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-normal">
                        (Xem chi tiết ↗)
                      </span>
                    </button>
                    {firstCv?.cv_level?.name && (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {firstCv.cv_level.name}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {[
                      firstCv?.candidate?.email,
                      firstCv?.candidate?.phone_number,
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Chưa cập nhật liên hệ'}
                  </div>
                </div>
              )}
            </div>

            {/* Email Checkbox Option (For single CV with Gmail intake import_id) */}
            {!isMultiple && applicationId && (
              <div className="mb-4 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendEmailAfterApprove}
                    onChange={(e) => setSendEmailAfterApprove(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <div>
                    <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                      📧 Soạn và gửi email mời phỏng vấn cho ứng viên
                    </div>
                    <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 leading-relaxed">
                      Chuyển sang màn hình xem trước và chỉnh sửa nội dung thư
                      mời trước khi gửi qua hệ thống Gmail công ty.
                    </p>
                  </div>
                </label>
              </div>
            )}

            {!isMultiple && !applicationId && (
              <div className="mb-4 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/20 p-3 text-[11px] text-amber-800 dark:text-amber-300">
                ℹ️ Hồ sơ này được tải lên thủ công (không thông qua luồng email
                của phiên tiếp nhận). Hệ thống sẽ chỉ ghi nhận kết quả phê duyệt
                nội bộ.
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#1E2638]">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmApprove}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-xs transition cursor-pointer"
              >
                {isSubmitting ? (
                  'Đang xử lý...'
                ) : sendEmailAfterApprove && applicationId && !isMultiple ? (
                  <>
                    Tiếp tục soạn email
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                      />
                    </svg>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    Xác nhận phê duyệt
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: EMAIL PREVIEW & SEND ── */}
        {step === 'preview_email' && (
          <div>
            {/* Header */}
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-[#1E2638]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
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
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Gửi thư mời phỏng vấn
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ứng viên:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {candidateName}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {loadingPreview ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                <div className="text-2xl mb-2 animate-spin">⏳</div>
                Đang chuẩn bị mẫu thư xem trước từ hệ thống...
              </div>
            ) : previewError ? (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                <div className="font-semibold">
                  ⚠️ Không thể tạo bản xem trước email
                </div>
                <p>{previewError}</p>
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      applicationId && fetchEmailPreview(applicationId)
                    }
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700 transition cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Warning notice from BE */}
                {previewData?.warning && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/40 text-[11px] text-blue-800 dark:text-blue-300">
                    <span className="shrink-0 text-xs">ℹ️</span>
                    <span>{previewData.warning}</span>
                  </div>
                )}

                {/* Recipient Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="cv-decision-email-recipient"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Người nhận (To)
                    </label>
                    {previewData?.recipient_source && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        Nguồn:{' '}
                        {previewData.recipient_source === 'CV'
                          ? 'Trích xuất từ CV'
                          : 'Người gửi thư gốc'}
                      </span>
                    )}
                  </div>
                  <input
                    id="cv-decision-email-recipient"
                    type="email"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="candidate@example.com"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                  />
                </div>

                {/* Sender info */}
                {previewData?.from_email && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span>
                      Gửi từ:{' '}
                      <code className="font-mono text-slate-700 dark:text-slate-300">
                        {previewData.from_email}
                      </code>
                    </span>
                    <span>•</span>
                    <span>
                      Phản hồi về:{' '}
                      <code className="font-mono text-slate-700 dark:text-slate-300">
                        {previewData.reply_to}
                      </code>
                    </span>
                  </div>
                )}

                {/* Subject Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="cv-decision-email-subject"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Tiêu đề email
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {subject.length}/200
                    </span>
                  </div>
                  <input
                    id="cv-decision-email-subject"
                    type="text"
                    value={subject}
                    maxLength={200}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Thông báo kết quả vòng hồ sơ..."
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                  />
                </div>

                {/* Body Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="cv-decision-email-body"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Nội dung thư
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {body.length}/20000
                    </span>
                  </div>
                  <textarea
                    id="cv-decision-email-body"
                    value={body}
                    rows={8}
                    maxLength={20000}
                    onChange={(e) => setBody(e.target.value)}
                    className="w-full text-xs font-mono leading-relaxed rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-3 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    💡 HR có thể tùy chỉnh lời chào và bổ sung các khung giờ
                    phỏng vấn dự kiến trước khi gửi.
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#1E2638]">
                  <button
                    type="button"
                    onClick={handleSkipSendEmail}
                    disabled={isSubmitting}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition cursor-pointer"
                  >
                    Bỏ qua gửi email
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isSubmitting}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
                    >
                      Đóng
                    </button>
                    <button
                      type="button"
                      onClick={handleSendEmail}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 shadow-xs transition cursor-pointer"
                    >
                      {isSubmitting ? (
                        'Đang gửi yêu cầu...'
                      ) : (
                        <>
                          <svg
                            className="w-4 h-4"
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
                          Xác nhận gửi email
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
