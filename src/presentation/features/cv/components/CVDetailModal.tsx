import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  CV_STATUSES,
  type Candidate,
  type CVDetail,
  type CvStatus,
  type SkillDetail,
} from '@/domain/models/CV'
import {
  EMPLOYMENT_TYPE_LABELS,
  GENDER_LABELS,
  PROCESSING_STATUS_LABELS,
  PROCESSING_STYLES,
  PROFICIENCY_LABELS,
  STATUS_LABELS,
  STATUS_STYLES,
  formatDate,
  formatDateTime,
  formatFileSize,
  formatMoney,
  formatMonth,
  formatYears,
  fromDatetimeLocalValue,
  getInitials,
  labelOf,
  resolveCvFileUrl,
  toDatetimeLocalValue,
  toNumber,
} from '../cvHelpers'
import CVFileViewerModal from './CVFileViewerModal'
import { EditCandidateModal } from './EditCandidateModal'
import { EditCvModal } from './EditCvModal'
import { CvOcrReviewModal } from './CvOcrReviewModal'
import { SendInterviewInvitationModal } from '@/presentation/features/interviews/components/SendInterviewInvitationModal'
import { useRepository } from '@/di/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { toast } from 'sonner'

interface CVDetailModalProps {
  cv: CVDetail | null
  isOpen: boolean
  onClose: () => void
  onApprove?: (cv: CVDetail) => void
  onReject?: (cv: CVDetail) => void
  onSendEmail?: (cv: CVDetail) => void
  screeningResult?: 'PENDING' | 'PASSED' | 'REJECTED' | null
  onUpdateCv?: (updatedCv: CVDetail) => void
  headerActions?: ReactNode
  onOpenScheduleModal?: (cv: CVDetail) => void
  readOnly?: boolean
}

type TabKey =
  | 'overview'
  | 'experience'
  | 'education'
  | 'projects'
  | 'certificates'
  | 'files'

const TAB_ORDER: TabKey[] = [
  'overview',
  'experience',
  'education',
  'projects',
  'certificates',
  'files',
]

// ── Building blocks ──────────────────────────────────────────────────────────
const Card = ({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) => (
  <div
    className={`rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm dark:border-[#222E42] dark:bg-[#131926] ${className}`}
  >
    {children}
  </div>
)

const CardTitle = ({
  children,
  dot = 'bg-stone-900 dark:bg-emerald-500',
}: {
  children: ReactNode
  dot?: string
}) => (
  <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-900 dark:text-white">
    <span className={`h-2 w-2 rounded-full ${dot}`} />
    {children}
  </h4>
)

const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-stone-200 bg-white p-10 text-center text-xs text-stone-400 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400">
    {children}
  </div>
)

const InfoRow = ({ label, value }: { label: string; value?: ReactNode }) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">{label}</span>
    <span className="text-right text-xs font-semibold text-stone-900 break-all dark:text-slate-200">
      {value || (
        <span className="font-normal italic text-stone-400 dark:text-slate-500">Chưa cập nhật</span>
      )}
    </span>
  </div>
)

const TextBlock = ({ label, text }: { label: string; text?: string | null }) =>
  text ? (
    <div className="space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 dark:text-slate-400">
        {label}
      </p>
      <p className="whitespace-pre-line text-xs leading-relaxed text-stone-600 dark:text-slate-300">
        {text}
      </p>
    </div>
  ) : null

const DateRange = ({
  start,
  end,
  isCurrent,
}: {
  start?: string | null
  end?: string | null
  isCurrent?: boolean
}) => {
  const s = formatMonth(start)
  const e = isCurrent ? 'Hiện tại' : formatMonth(end)
  if (!s && !e) return null
  return (
    <span className="whitespace-nowrap rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-medium text-stone-600 dark:bg-[#1C2638] dark:text-slate-300">
      {s || '…'} – {e || '…'}
    </span>
  )
}

const ExtLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 font-semibold text-stone-600 underline decoration-stone-300 underline-offset-2 hover:text-stone-900 hover:decoration-stone-900 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-white dark:hover:decoration-white"
  >
    {children} ↗
  </a>
)

const Icon = ({ d }: { d: string }) => (
  <svg
    className="h-3.5 w-3.5 text-stone-400 dark:text-slate-400"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
  </svg>
)

const SkillPill = ({ skill }: { skill: SkillDetail }) => {
  const years = toNumber(skill.years_of_experience)
  return (
    <span
      title={skill.description || undefined}
      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm dark:border-[#222E42] dark:bg-[#101725] dark:text-slate-200"
    >
      {skill.name}
      {years !== null && years > 0 && (
        <span className="rounded-full bg-stone-900 px-1.5 text-[10px] font-bold text-white dark:bg-emerald-600">
          {years}y
        </span>
      )}
    </span>
  )
}

const EditIconButton = ({
  onClick,
  title = 'Chỉnh sửa',
  disabled = false,
}: {
  onClick: () => void
  title?: string
  disabled?: boolean
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    title={disabled ? 'Hiring Manager chỉ có quyền xem hồ sơ' : title}
    aria-label={title}
    className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/80 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-stone-400"
  >
    <svg
      className="w-3.5 h-3.5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
      />
    </svg>
  </button>
)

// ── Component ────────────────────────────────────────────────────────────────
export default function CVDetailModal({
  cv: initialCv,
  isOpen,
  onClose,
  onApprove,
  onReject,
  onSendEmail,
  screeningResult,
  onUpdateCv,
  headerActions,
  onOpenScheduleModal,
  readOnly = false,
}: CVDetailModalProps) {
  const { cvRepository } = useRepository()
  const { user } = useAuth()
  const userRoleName = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const isReadOnly =
    readOnly ||
    userRoleName === 'hiring_manager' ||
    userRoleName.includes('hiring_manager')
  const [currentCv, setCurrentCv] = useState<CVDetail | null>(initialCv)
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const paneRefs = useRef<(HTMLDivElement | null)[]>([])
  const isTransitioningRef = useRef(false)
  const overscrollDeltaRef = useRef(0)
  const overscrollResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartYRef = useRef<number | null>(null)
  const touchStartXRef = useRef<number | null>(null)

  const switchTab = useCallback(
    (targetTab: TabKey) => {
      if (isTransitioningRef.current || targetTab === activeTab) return

      const targetIdx = TAB_ORDER.indexOf(targetTab)

      isTransitioningRef.current = true
      overscrollDeltaRef.current = 0
      setActiveTab(targetTab)

      const targetPane = paneRefs.current[targetIdx]
      if (targetPane) {
        targetPane.scrollTop = 0
      }

      setTimeout(() => {
        const tabBtn = document.getElementById(`cv-detail-tab-${targetTab}`)
        if (tabBtn) {
          tabBtn.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'center',
          })
        }
      }, 50)

      setTimeout(() => {
        isTransitioningRef.current = false
      }, 450)
    },
    [activeTab],
  )

  const handleNextTab = useCallback(() => {
    const currentIndex = TAB_ORDER.indexOf(activeTab)
    if (currentIndex < TAB_ORDER.length - 1) {
      switchTab(TAB_ORDER[currentIndex + 1])
    }
  }, [activeTab, switchTab])

  const handlePrevTab = useCallback(() => {
    const currentIndex = TAB_ORDER.indexOf(activeTab)
    if (currentIndex > 0) {
      switchTab(TAB_ORDER[currentIndex - 1])
    }
  }, [activeTab, switchTab])

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isTransitioningRef.current) return

    const el = e.currentTarget
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 10
    const isAtTop = el.scrollTop <= 5

    if (e.deltaY > 0 && isAtBottom) {
      overscrollDeltaRef.current += e.deltaY
      if (overscrollResetTimerRef.current) {
        clearTimeout(overscrollResetTimerRef.current)
      }
      overscrollResetTimerRef.current = setTimeout(() => {
        overscrollDeltaRef.current = 0
      }, 250)

      if (overscrollDeltaRef.current >= 80) {
        overscrollDeltaRef.current = 0
        const currentIndex = TAB_ORDER.indexOf(activeTab)
        if (currentIndex < TAB_ORDER.length - 1) {
          handleNextTab()
        }
      }
    } else if (e.deltaY < 0 && isAtTop) {
      overscrollDeltaRef.current += e.deltaY
      if (overscrollResetTimerRef.current) {
        clearTimeout(overscrollResetTimerRef.current)
      }
      overscrollResetTimerRef.current = setTimeout(() => {
        overscrollDeltaRef.current = 0
      }, 250)

      if (overscrollDeltaRef.current <= -80) {
        overscrollDeltaRef.current = 0
        const currentIndex = TAB_ORDER.indexOf(activeTab)
        if (currentIndex > 0) {
          handlePrevTab()
        }
      }
    } else {
      overscrollDeltaRef.current = 0
    }
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0].clientY
    touchStartXRef.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      touchStartYRef.current === null ||
      touchStartXRef.current === null ||
      isTransitioningRef.current
    ) {
      return
    }

    const deltaY = touchStartYRef.current - e.changedTouches[0].clientY
    const deltaX = touchStartXRef.current - e.changedTouches[0].clientX
    touchStartYRef.current = null
    touchStartXRef.current = null

    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      if (deltaX > 0) handleNextTab()
      else handlePrevTab()
      return
    }

    const el = e.currentTarget
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 15
    const isAtTop = el.scrollTop <= 5

    if (deltaY > 50 && isAtBottom) {
      handleNextTab()
    } else if (deltaY < -50 && isAtTop) {
      handlePrevTab()
    }
  }

  const [previewFile, setPreviewFile] = useState<{
    name: string
    url: string
    size?: number
    cvId?: string
  } | null>(null)

  // Edit Modals
  const [isEditCandidateOpen, setIsEditCandidateOpen] = useState(false)
  const [isEditCvOpen, setIsEditCvOpen] = useState(false)
  const [defaultTabEditCv, setDefaultTabEditCv] = useState<'general' | 'skills' | 'languages'>('general')
  const [isOcrReviewOpen, setIsOcrReviewOpen] = useState(false)
  const [isLoadingFresh, setIsLoadingFresh] = useState(false)

  // Note state
  const [isEditingNote, setIsEditingNote] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [isSavingNote, setIsSavingNote] = useState(false)

  // Interview Schedule state
  const [isEditingSchedule, setIsEditingSchedule] = useState(false)
  const [scheduleInput, setScheduleInput] = useState('')
  const [isSavingSchedule, setIsSavingSchedule] = useState(false)
  const [isInvitationModalOpen, setIsInvitationModalOpen] = useState(false)

  // Status transition state
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  useEffect(() => {
    setCurrentCv(initialCv)
    setNoteText(initialCv?.note || '')
    setIsEditingNote(false)
    setScheduleInput(toDatetimeLocalValue(initialCv?.interview_schedule))
    setIsEditingSchedule(false)
  }, [initialCv])

  // Auto-fetch fresh full CV detail when modal is opened
  useEffect(() => {
    if (!isOpen || !initialCv?.id) return
    let isMounted = true
    setIsLoadingFresh(true)
    cvRepository
      .getCvDetail(initialCv.id)
      .then((fresh) => {
        if (isMounted && fresh) {
          setCurrentCv(fresh)
          setNoteText(fresh.note || '')
          setScheduleInput(toDatetimeLocalValue(fresh.interview_schedule))
        }
      })
      .catch(() => {
        // Fall back to initialCv
      })
      .finally(() => {
        if (isMounted) setIsLoadingFresh(false)
      })
    return () => {
      isMounted = false
    }
  }, [isOpen, initialCv?.id, cvRepository])

  useEffect(() => {
    if (isOpen) {
      setActiveTab('overview')
      paneRefs.current.forEach((pane) => {
        if (pane) pane.scrollTop = 0
      })
    }
  }, [isOpen, initialCv?.id])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !currentCv) return null
  const cv = currentCv

  const handleSaveNote = async () => {
    if (!cv) return
    setIsSavingNote(true)
    try {
      const clean = noteText.trim() || null
      const res = await cvRepository.updateCvNote(cv.id, clean)
      const nextCv: CVDetail = { ...cv, note: res.note }
      setCurrentCv(nextCv)
      setIsEditingNote(false)
      toast.success(
        clean ? 'Đã lưu ghi chú nội bộ HR!' : 'Đã xóa ghi chú nội bộ.',
      )
      onUpdateCv?.(nextCv)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể lưu ghi chú.',
      )
    } finally {
      setIsSavingNote(false)
    }
  }

  const handleDeleteNote = async () => {
    if (!cv) return
    setIsSavingNote(true)
    try {
      const res = await cvRepository.updateCvNote(cv.id, null)
      const nextCv: CVDetail = { ...cv, note: res.note }
      setCurrentCv(nextCv)
      setNoteText('')
      setIsEditingNote(false)
      toast.success('Đã xóa ghi chú nội bộ thành công!')
      onUpdateCv?.(nextCv)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể xóa ghi chú.',
      )
    } finally {
      setIsSavingNote(false)
    }
  }

  const handleSaveSchedule = async (isoOrNull: string | null) => {
    if (!cv) return
    setIsSavingSchedule(true)
    try {
      const res = await cvRepository.updateInterviewSchedule(cv.id, isoOrNull)
      const nextCv: CVDetail = {
        ...cv,
        interview_schedule: res.interview_schedule,
      }
      setCurrentCv(nextCv)
      setIsEditingSchedule(false)
      toast.success(
        isoOrNull
          ? 'Đã cập nhật lịch hẹn phỏng vấn!'
          : 'Đã hủy lịch hẹn phỏng vấn.',
      )
      if (isoOrNull) {
        setIsInvitationModalOpen(true)
      }
      onUpdateCv?.(nextCv)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật lịch phỏng vấn.',
      )
    } finally {
      setIsSavingSchedule(false)
    }
  }

  const handleScheduleSubmit = () => {
    const iso = fromDatetimeLocalValue(scheduleInput)
    if (!iso) {
      toast.error('Vui lòng chọn ngày và giờ hợp lệ.')
      return
    }
    handleSaveSchedule(iso)
  }

  const handleStatusChange = async (newStatus: CvStatus) => {
    if (!cv || cv.status === newStatus) return
    setIsUpdatingStatus(true)
    try {
      const res = await cvRepository.updateCvStatus(cv.id, newStatus)
      const nextCv: CVDetail = { ...cv, status: res.status }
      setCurrentCv(nextCv)
      toast.success(`Đã chuyển trạng thái sang: ${STATUS_LABELS[newStatus]}`)
      onUpdateCv?.(nextCv)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật trạng thái hồ sơ.',
      )
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const handleCandidateUpdated = (updatedCandidate: Candidate) => {
    if (!cv) return
    const nextCv: CVDetail = { ...cv, candidate: updatedCandidate }
    setCurrentCv(nextCv)
    onUpdateCv?.(nextCv)
  }

  const handleCvUpdated = (updatedCv: CVDetail) => {
    setCurrentCv(updatedCv)
    onUpdateCv?.(updatedCv)
  }

  const { candidate } = cv
  const statusStyle = STATUS_STYLES[cv.status] ?? STATUS_STYLES.draft
  const technicalSkills = cv.skills.filter((s) => s.skill_type !== 'SOFT')
  const softSkills = cv.skills.filter((s) => s.skill_type === 'SOFT')
  const isSessionScreening = Boolean(onApprove || onReject)

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = [
    { key: 'overview', label: 'Tổng quan' },
    {
      key: 'experience',
      label: 'Kinh nghiệm',
      count: cv.work_experiences.length,
    },
    { key: 'education', label: 'Học vấn', count: cv.educations.length },
    { key: 'projects', label: 'Dự án', count: cv.projects.length },
    { key: 'certificates', label: 'Chứng chỉ', count: cv.certificates.length },
    { key: 'files', label: 'Tệp CV', count: cv.files.length },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:p-6"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white font-sans shadow-2xl animate-in zoom-in-95 duration-200 dark:border-[#222E42] dark:bg-[#0B0F17] dark:text-slate-100">
        {/* ── Header ── */}
        <div className="relative border-b border-stone-200 bg-gradient-to-b from-stone-50 to-white px-6 pt-5 sm:px-8 dark:border-[#222E42] dark:from-[#131926] dark:to-[#0B0F17]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-stone-800 to-stone-950 text-base font-bold text-white shadow-sm ring-4 ring-white dark:ring-[#1E293B]">
                {getInitials(candidate.full_name)}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="cv-detail-title"
                    className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl dark:text-white"
                  >
                    {candidate.full_name || 'Ứng viên'}
                  </h2>
                  {isLoadingFresh && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 dark:text-slate-500 animate-pulse">
                      <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Đang đồng bộ...
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.badge}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                    />
                    {labelOf(STATUS_LABELS, cv.status)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PROCESSING_STYLES[cv.processing_status] ?? 'border-stone-200 bg-stone-50 text-stone-600'}`}
                  >
                    AI:{' '}
                    {labelOf(PROCESSING_STATUS_LABELS, cv.processing_status)}
                  </span>
                  {cv.cv_level && (
                    <span
                      title={cv.cv_level.description || undefined}
                      className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      {cv.cv_level.name}
                    </span>
                  )}
                </div>

                <p className="text-sm font-medium text-stone-600 dark:text-slate-300">
                  {cv.title || 'Chưa cập nhật vị trí ứng tuyển'}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-stone-500 dark:text-slate-400">
                  {candidate.email && (
                    <a
                      href={`mailto:${candidate.email}`}
                      className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white"
                    >
                      <Icon d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      {candidate.email}
                    </a>
                  )}
                  {candidate.phone_number && (
                    <a
                      href={`tel:${candidate.phone_number}`}
                      className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white"
                    >
                      <Icon d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      {candidate.phone_number}
                    </a>
                  )}
                  {candidate.address && (
                    <span className="inline-flex items-center gap-1.5">
                      <Icon d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      {candidate.address}
                    </span>
                  )}
                  {candidate.linked_in_url && (
                    <ExtLink href={candidate.linked_in_url}>LinkedIn</ExtLink>
                  )}
                  {candidate.github_url && (
                    <ExtLink href={candidate.github_url}>GitHub</ExtLink>
                  )}
                  {candidate.portfolio_url && (
                    <ExtLink href={candidate.portfolio_url}>Portfolio</ExtLink>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {headerActions ? (
                headerActions
              ) : (
                <>
                  {/* If in session screening context: show session decision buttons */}
                  {isSessionScreening ? (
                    <>
                      {screeningResult === 'PASSED' ? (
                        <>
                          <span className="inline-flex h-9 items-center gap-1 px-3 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            ✓ Đã duyệt vào phỏng vấn
                          </span>
                          {!isReadOnly && onSendEmail && (
                            <button
                              type="button"
                              onClick={() => onSendEmail(cv)}
                              className="rs-btn-cv-email px-3.5 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
                              title="Gửi thư mời phỏng vấn cho ứng viên"
                            >
                              ✉ Mời phỏng vấn
                            </button>
                          )}
                        </>
                      ) : screeningResult === 'REJECTED' ? (
                        <span className="inline-flex h-9 items-center gap-1 px-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                          ✕ Đã từ chối
                        </span>
                      ) : !isReadOnly ? (
                        <>
                          {onReject && (
                            <button
                              type="button"
                              onClick={() => onReject(cv)}
                              className="rs-btn-cv-reject px-3.5 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
                              title="Từ chối hồ sơ ứng viên"
                            >
                              ✕ Từ chối
                            </button>
                          )}
                          {onApprove && (
                            <button
                              type="button"
                              onClick={() => onApprove(cv)}
                              className="rs-btn-cv-approve px-3.5 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
                              title="Phê duyệt hồ sơ vào vòng tạo phỏng vấn"
                            >
                              ✓ Phê duyệt vào phỏng vấn
                            </button>
                          )}
                        </>
                      ) : null}
                    </>
                  ) : !isReadOnly ? (
                    /* Independent CV Hub / Interview Pipeline controls */
                    <>
                      {(cv.status === 'cv_failed' ||
                        cv.status === 'interview_failed') && (
                        <button
                          type="button"
                          disabled={isUpdatingStatus}
                          onClick={() => handleStatusChange('active')}
                          className="inline-flex h-9 items-center gap-1 px-3 rounded-xl text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200 hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-300 dark:border-[#2E3C54] transition cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Khôi phục trạng thái hồ sơ về hoạt động"
                        >
                          ↩ Khôi phục hồ sơ
                        </button>
                      )}

                      {/* Status manual dropdown selector */}
                      <div className="relative">
                        <select
                          value={cv.status}
                          disabled={isUpdatingStatus}
                          onChange={(e) =>
                            handleStatusChange(e.target.value as CvStatus)
                          }
                          aria-label="Cập nhật trạng thái hồ sơ"
                          className="h-9 appearance-none rounded-xl border border-stone-200 bg-white py-1 pl-3 pr-8 text-xs font-semibold text-stone-700 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {CV_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              Trạng thái: {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                        <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                          <svg
                            className="h-3.5 w-3.5 text-stone-400"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </div>
                      </div>
                    </>
                  ) : null}
                </>
              )}

              <button
                id="cv-detail-close-x"
                type="button"
                aria-label="Đóng"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-500 shadow-sm transition hover:bg-stone-100 hover:text-stone-800 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400 dark:hover:bg-[#182235] dark:hover:text-white cursor-pointer"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* OCR Review Banner if status is review_required */}
          {(cv.processing_status?.toLowerCase() === 'review_required' ||
            cv.files?.some(
              (f) => f.processing_status?.toLowerCase() === 'review_required',
            )) && (
            <div className="mt-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 flex items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <span className="text-base">⚠️</span>
                <span>
                  <strong>Hồ sơ cần duyệt OCR:</strong> AI đã nhận diện văn bản từ ảnh/bản scan CV này nhưng cần HR kiểm tra lại trước khi hoàn tất bóc tách dữ liệu.
                </span>
              </div>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => setIsOcrReviewOpen(true)}
                  title="Rà soát & Duyệt OCR"
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition cursor-pointer shrink-0"
                >
                  🔍 Rà soát &amp; Duyệt OCR ↗
                </button>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="mt-5 flex items-center gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                id={`cv-detail-tab-${t.key}`}
                type="button"
                onClick={() => switchTab(t.key)}
                className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 pb-3 text-xs font-semibold transition sm:text-sm ${
                  activeTab === t.key
                    ? 'border-emerald-600 text-emerald-600 dark:border-emerald-500 dark:text-emerald-400'
                    : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
                {t.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-bold ${activeTab === t.key ? 'bg-emerald-600 text-white dark:bg-emerald-500' : 'bg-stone-100 text-stone-500 dark:bg-[#1C2638] dark:text-slate-400'}`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Body (Carousel Container) ── */}
        <div className="relative flex-1 overflow-hidden bg-stone-50/40 dark:bg-[#0B0F17]">
          <div
            className="cv-tab-track"
            style={{
              transform: `translate3d(-${TAB_ORDER.indexOf(activeTab) * 100}%, 0, 0)`,
            }}
          >
            {/* OVERVIEW */}
            <div
              ref={(el) => {
                paneRefs.current[0] = el
              }}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="cv-tab-pane p-6 sm:p-8"
              aria-hidden={activeTab !== 'overview'}
            >
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <div className="flex items-center justify-between mb-2">
                    <CardTitle>Tóm tắt hồ sơ</CardTitle>
                    {!isReadOnly && (
                      <EditIconButton
                        onClick={() => {
                          setDefaultTabEditCv('general')
                          setIsEditCvOpen(true)
                        }}
                        title="Chỉnh sửa tóm tắt hồ sơ"
                      />
                    )}
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {cv.summary ||
                      'Chưa có thông tin tóm tắt cho ứng viên này.'}
                  </p>
                </Card>

                <Card>
                  <div className="flex items-center justify-between mb-3">
                    <CardTitle>
                      Kỹ năng chuyên môn ({technicalSkills.length})
                    </CardTitle>
                    {!isReadOnly && (
                      <EditIconButton
                        onClick={() => {
                          setDefaultTabEditCv('skills')
                          setIsEditCvOpen(true)
                        }}
                        title="Chỉnh sửa kỹ năng chuyên môn"
                      />
                    )}
                  </div>
                  {technicalSkills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {technicalSkills.map((s) => (
                        <SkillPill key={s.cv_skill_id} skill={s} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-slate-400 dark:text-slate-500">
                      Chưa có kỹ năng chuyên môn.
                    </p>
                  )}
                </Card>

                <Card>
                  <div className="flex items-center justify-between mb-3">
                    <CardTitle dot="bg-amber-500">
                      Kỹ năng mềm ({softSkills.length})
                    </CardTitle>
                    {!isReadOnly && (
                      <EditIconButton
                        onClick={() => {
                          setDefaultTabEditCv('skills')
                          setIsEditCvOpen(true)
                        }}
                        title="Chỉnh sửa kỹ năng mềm"
                      />
                    )}
                  </div>
                  {softSkills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {softSkills.map((s) => (
                        <SkillPill key={s.cv_skill_id} skill={s} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-slate-400 dark:text-slate-500">
                      Chưa có kỹ năng mềm.
                    </p>
                  )}
                </Card>

                <Card>
                  <div className="flex items-center justify-between mb-3">
                    <CardTitle dot="bg-sky-500">
                      Ngoại ngữ ({cv.languages.length})
                    </CardTitle>
                    {!isReadOnly && (
                      <EditIconButton
                        onClick={() => {
                          setDefaultTabEditCv('languages')
                          setIsEditCvOpen(true)
                        }}
                        title="Chỉnh sửa ngoại ngữ"
                      />
                    )}
                  </div>
                  {cv.languages.length ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {cv.languages.map((l) => (
                        <div
                          key={l.cv_language_id}
                          className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#101725] px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              {l.name}
                              {l.code && (
                                <span className="ml-1.5 font-mono text-[10px] uppercase text-slate-400 dark:text-slate-500">
                                  {l.code}
                                </span>
                              )}
                            </p>
                            {l.certificate && (
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {l.certificate}
                              </p>
                            )}
                          </div>
                          {l.proficiency && (
                            <span className="shrink-0 rounded-md bg-white dark:bg-[#1C2638] border border-transparent dark:border-[#2E3C54] px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-200 shadow-xs">
                              {labelOf(PROFICIENCY_LABELS, l.proficiency)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-slate-400 dark:text-slate-500">
                      Chưa ghi nhận ngoại ngữ.
                    </p>
                  )}
                </Card>
              </div>

              <div className="space-y-6">
                {/* Interview Schedule Card (Hidden in session screening context) */}
                {!isSessionScreening && (
                  <Card className="border-teal-200/80 bg-teal-50/30 dark:border-teal-900/40 dark:bg-teal-950/20">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                        Lịch hẹn phỏng vấn
                      </h4>
                      {!isEditingSchedule && !isReadOnly && (
                        <div className="flex items-center gap-2">
                          {cv.interview_schedule && (
                            <>
                              <button
                                type="button"
                                onClick={() => setIsInvitationModalOpen(true)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                title="Gửi thư mời phỏng vấn qua Gmail"
                              >
                                ✉ Gửi thư mời
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveSchedule(null)}
                                disabled={isSavingSchedule}
                                title="Hủy lịch phỏng vấn"
                                className="text-[11px] font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline"
                              >
                                Hủy lịch
                              </button>
                            </>
                          )}
                          <EditIconButton
                            onClick={() => {
                              if (onOpenScheduleModal && cv) {
                                onOpenScheduleModal(cv)
                              } else {
                                setScheduleInput(
                                  toDatetimeLocalValue(cv.interview_schedule),
                                )
                                setIsEditingSchedule(true)
                              }
                            }}
                            title={cv.interview_schedule ? 'Đổi lịch phỏng vấn' : 'Đặt lịch phỏng vấn'}
                          />
                        </div>
                      )}
                    </div>

                    {isEditingSchedule ? (
                      <div className="space-y-2 mt-2">
                        <label className="block text-[11px] font-medium text-teal-900 dark:text-teal-200">
                          Chọn ngày và giờ phỏng vấn:
                        </label>
                        <input
                          type="datetime-local"
                          value={scheduleInput}
                          onChange={(e) => setScheduleInput(e.target.value)}
                          className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition font-medium"
                        />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          {cv.interview_schedule ? (
                            <button
                              type="button"
                              onClick={() => handleSaveSchedule(null)}
                              disabled={isSavingSchedule}
                              className="text-[11px] text-rose-600 hover:text-rose-700 dark:text-rose-400 font-medium cursor-pointer"
                            >
                              Xóa lịch
                            </button>
                          ) : (
                            <div />
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setScheduleInput(
                                  toDatetimeLocalValue(cv.interview_schedule),
                                )
                                setIsEditingSchedule(false)
                              }}
                              disabled={isSavingSchedule}
                              className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={handleScheduleSubmit}
                              disabled={isSavingSchedule}
                              className="px-3 py-1 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer"
                            >
                              {isSavingSchedule ? 'Đang lưu...' : 'Lưu lịch'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : cv.interview_schedule ? (
                      <div className="mt-2 rounded-xl bg-white/80 dark:bg-[#101725] p-3 border border-teal-200/60 dark:border-teal-800/60 flex items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                              />
                            </svg>
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              {formatDateTime(cv.interview_schedule)}
                            </p>
                            <p className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
                              Đã xếp lịch phỏng vấn
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-teal-100/70 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-300/70 dark:border-teal-700/60 px-2 py-0.5 text-[10px] font-bold">
                          Đã lên lịch
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1 flex items-center justify-between py-1">
                        <p className="text-xs italic text-slate-400 dark:text-slate-500">
                          Chưa đặt lịch phỏng vấn.
                        </p>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              if (onOpenScheduleModal && cv) {
                                onOpenScheduleModal(cv)
                              } else {
                                setScheduleInput(
                                  toDatetimeLocalValue(cv.interview_schedule),
                                )
                                setIsEditingSchedule(true)
                              }
                            }}
                            title="Đặt lịch phỏng vấn"
                            className="text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400 cursor-pointer hover:underline"
                          >
                            + Đặt lịch
                          </button>
                        )}
                      </div>
                    )}
                  </Card>
                )}

                {/* Note Card */}
                <Card>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Ghi chú
                    </h4>
                    {!isEditingNote && !isReadOnly && (
                      <EditIconButton
                        onClick={() => setIsEditingNote(true)}
                        title="Chỉnh sửa ghi chú"
                      />
                    )}
                  </div>

                  {isEditingNote ? (
                    <div className="space-y-2 mt-2">
                      <textarea
                        rows={3}
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Nhập ghi chú đánh giá hoặc lưu ý về ứng viên..."
                        className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition leading-relaxed"
                      />
                      <div className="flex items-center justify-between gap-2 pt-1">
                        {cv.note ? (
                          <button
                            type="button"
                            onClick={handleDeleteNote}
                            disabled={isSavingNote}
                            className="text-[11px] text-rose-600 hover:text-rose-700 dark:text-rose-400 font-medium cursor-pointer"
                          >
                            Xóa ghi chú
                          </button>
                        ) : (
                          <div />
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setNoteText(cv.note || '')
                              setIsEditingNote(false)
                            }}
                            disabled={isSavingNote}
                            className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveNote}
                            disabled={isSavingNote}
                            className="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
                          >
                            {isSavingNote ? 'Đang lưu...' : 'Lưu'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line mt-1">
                      {cv.note || (
                        <span className="italic text-slate-400 dark:text-slate-500">
                          Chưa có ghi chú cho hồ sơ này.
                        </span>
                      )}
                    </p>
                  )}
                </Card>

                <Card>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Thông tin hồ sơ
                    </h4>
                    {!isReadOnly && (
                      <EditIconButton
                        onClick={() => {
                          setDefaultTabEditCv('general')
                          setIsEditCvOpen(true)
                        }}
                        title="Chỉnh sửa thông tin hồ sơ"
                      />
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-[#222E42]">
                    <InfoRow
                      label="Tổng kinh nghiệm"
                      value={formatYears(
                        cv.total_months_of_experience != null
                          ? cv.total_months_of_experience / 12
                          : cv.total_years_of_experience,
                      )}
                    />
                    <InfoRow label="Cấp bậc" value={cv.cv_level?.name} />
                    <InfoRow
                      label="Lương mong muốn"
                      value={formatMoney(cv.expected_salary, cv.currency)}
                    />
                    <InfoRow
                      label="Có thể bắt đầu"
                      value={formatDate(cv.available_from)}
                    />
                    <InfoRow
                      label="Ngày tạo"
                      value={formatDateTime(cv.created_at)}
                    />
                    <InfoRow
                      label="Cập nhật"
                      value={formatDateTime(cv.updated_at)}
                    />
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Thông tin ứng viên
                    </h4>
                    {!isReadOnly && (
                      <EditIconButton
                        onClick={() => setIsEditCandidateOpen(true)}
                        title="Chỉnh sửa thông tin ứng viên"
                      />
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-[#222E42]">
                    <InfoRow label="Họ tên" value={candidate.full_name} />
                    <InfoRow
                      label="Giới tính"
                      value={labelOf(GENDER_LABELS, candidate.gender)}
                    />
                    <InfoRow
                      label="Ngày sinh"
                      value={formatDate(candidate.date_of_birth)}
                    />
                    <InfoRow label="Email" value={candidate.email} />
                    <InfoRow
                      label="Điện thoại"
                      value={candidate.phone_number}
                    />
                    <InfoRow label="Địa chỉ" value={candidate.address} />
                  </div>
                </Card>

                {cv.cv_level?.description && (
                  <Card>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                      Mô tả cấp bậc · {cv.cv_level.name}
                    </h4>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {cv.cv_level.description}
                    </p>
                  </Card>
                )}
              </div>
            </div>
          </div>

          {/* EXPERIENCE */}
            <div
              ref={(el) => {
                paneRefs.current[1] = el
              }}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="cv-tab-pane p-6 sm:p-8"
              aria-hidden={activeTab !== 'experience'}
            >
              <div className="mx-auto max-w-4xl">
              {cv.work_experiences.length ? (
                <ol className="relative space-y-4 border-l-2 border-slate-200 dark:border-[#222E42] pl-6">
                  {cv.work_experiences.map((exp) => (
                    <li key={exp.id} className="relative">
                      <span
                        className={`absolute -left-[31px] top-5 h-3 w-3 rounded-full ring-4 ring-slate-50 dark:ring-[#0B0F17] ${exp.is_current ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'}`}
                      />
                      <Card className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-base font-bold text-slate-900 dark:text-white">
                              {exp.position || 'Vị trí công việc'}
                            </h4>
                            <p className="mt-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                              {exp.company_name || 'Doanh nghiệp'}
                              {exp.location && (
                                <span className="font-normal text-slate-400">
                                  {' '}
                                  · {exp.location}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {exp.employment_type && (
                              <span className="rounded-full border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#1E293B] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-200">
                                {labelOf(
                                  EMPLOYMENT_TYPE_LABELS,
                                  exp.employment_type,
                                )}
                              </span>
                            )}
                            {exp.is_current && (
                              <span className="rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Đang làm việc
                              </span>
                            )}
                            <DateRange
                              start={exp.start_date}
                              end={exp.end_date}
                              isCurrent={exp.is_current}
                            />
                          </div>
                        </div>
                        {(exp.description ||
                          exp.responsibilities ||
                          exp.achievements) && (
                          <div className="space-y-3 border-t border-slate-100 dark:border-[#1E2638] pt-3">
                            <TextBlock label="Mô tả" text={exp.description} />
                            <TextBlock
                              label="Trách nhiệm"
                              text={exp.responsibilities}
                            />
                            <TextBlock
                              label="Thành tích"
                              text={exp.achievements}
                            />
                          </div>
                        )}
                      </Card>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>
                  Chưa có dữ liệu kinh nghiệm làm việc trong CV này.
                </Empty>
              )}
            </div>
          </div>

          {/* EDUCATION */}
            <div
              ref={(el) => {
                paneRefs.current[2] = el
              }}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="cv-tab-pane p-6 sm:p-8"
              aria-hidden={activeTab !== 'education'}
            >
              <div className="mx-auto max-w-4xl space-y-4">
              {cv.educations.length ? (
                cv.educations.map((edu) => {
                  const gpa = toNumber(edu.gpa)
                  return (
                    <Card key={edu.id} className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {edu.institution || 'Cơ sở đào tạo'}
                          </h4>
                          <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            {[edu.degree, edu.field_of_study]
                              .filter(Boolean)
                              .join(' · ') || 'Chưa rõ bằng cấp'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {gpa !== null && (
                            <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                              GPA {gpa}
                            </span>
                          )}
                          <DateRange
                            start={edu.start_date}
                            end={edu.end_date}
                          />
                        </div>
                      </div>
                      {edu.description && (
                        <p className="whitespace-pre-line border-t border-slate-100 dark:border-[#222E42] pt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {edu.description}
                        </p>
                      )}
                    </Card>
                  )
                })
              ) : (
                <Empty>Chưa có dữ liệu học vấn.</Empty>
              )}
            </div>
          </div>

          {/* PROJECTS */}
            <div
              ref={(el) => {
                paneRefs.current[3] = el
              }}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="cv-tab-pane p-6 sm:p-8"
              aria-hidden={activeTab !== 'projects'}
            >
              <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
              {cv.projects.length ? (
                cv.projects.map((p) => (
                  <Card key={p.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {p.name || 'Dự án'}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {p.role && (
                            <span className="rounded-md bg-slate-100 dark:bg-[#1E293B] px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              {p.role}
                            </span>
                          )}
                          {p.team_size ? (
                            <span className="rounded-md bg-slate-100 dark:bg-[#1E293B] px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              Team {p.team_size} người
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <DateRange start={p.start_date} end={p.end_date} />
                    </div>
                    <TextBlock label="Mô tả" text={p.description} />
                    <TextBlock label="Trách nhiệm" text={p.responsibilities} />
                    <TextBlock label="Thành tích" text={p.achievements} />
                    {(p.project_url || p.github_url) && (
                      <div className="flex items-center gap-4 border-t border-slate-100 dark:border-[#222E42] pt-2 text-xs">
                        {p.project_url && (
                          <ExtLink href={p.project_url}>Xem dự án</ExtLink>
                        )}
                        {p.github_url && (
                          <ExtLink href={p.github_url}>GitHub</ExtLink>
                        )}
                      </div>
                    )}
                  </Card>
                ))
              ) : (
                <div className="md:col-span-2">
                  <Empty>Chưa ghi nhận dự án cụ thể.</Empty>
                </div>
              )}
            </div>
          </div>

          {/* CERTIFICATES */}
            <div
              ref={(el) => {
                paneRefs.current[4] = el
              }}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="cv-tab-pane p-6 sm:p-8"
              aria-hidden={activeTab !== 'certificates'}
            >
              <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
              {cv.certificates.length ? (
                cv.certificates.map((c) => {
                  const expired = c.expiration_date
                    ? new Date(c.expiration_date) < new Date()
                    : false
                  return (
                    <Card key={c.id} className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {c.name || 'Chứng chỉ'}
                          </h4>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {c.issuing_organization || 'Chưa rõ tổ chức cấp'}
                          </p>
                        </div>
                        {c.expiration_date && (
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${expired ? 'border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' : 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'}`}
                          >
                            {expired ? 'Hết hạn' : 'Còn hiệu lực'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {c.issue_date && (
                          <span>
                            Ngày cấp:{' '}
                            <b className="text-slate-700 dark:text-slate-200">
                              {formatDate(c.issue_date)}
                            </b>
                          </span>
                        )}
                        {c.expiration_date && (
                          <span>
                            Hết hạn:{' '}
                            <b className="text-slate-700 dark:text-slate-200">
                              {formatDate(c.expiration_date)}
                            </b>
                          </span>
                        )}
                        {c.credential_id && (
                          <span>
                            Mã:{' '}
                            <b className="font-mono text-slate-700 dark:text-slate-200">
                              {c.credential_id}
                            </b>
                          </span>
                        )}
                      </div>
                      {c.description && (
                        <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {c.description}
                        </p>
                      )}
                      {c.credential_url && (
                        <div className="border-t border-slate-100 dark:border-[#222E42] pt-2 text-xs">
                          <ExtLink href={c.credential_url}>
                            Xác minh chứng chỉ
                          </ExtLink>
                        </div>
                      )}
                    </Card>
                  )
                })
              ) : (
                <div className="md:col-span-2">
                  <Empty>Chưa có thông tin chứng chỉ.</Empty>
                </div>
              )}
            </div>
          </div>

          {/* FILES */}
            <div
              ref={(el) => {
                paneRefs.current[5] = el
              }}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="cv-tab-pane p-6 sm:p-8"
              aria-hidden={activeTab !== 'files'}
            >
              <div className="mx-auto max-w-4xl space-y-3">
              {cv.files.length ? (
                cv.files.map((f) => {
                  const fileUrl = resolveCvFileUrl(f.file_path, cv.id)
                  return (
                    <div
                      key={f.id}
                      onClick={() =>
                        setPreviewFile({
                          name: f.file_name,
                          url: fileUrl,
                          size: f.file_size,
                          cvId: cv.id,
                        })
                      }
                      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 shadow-xs hover:border-emerald-500 dark:hover:border-emerald-500 transition cursor-pointer"
                      title="Bấm để xem trước tệp CV"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[11px] font-bold uppercase text-rose-600 dark:text-rose-400 ring-1 ring-rose-200/50 dark:ring-rose-800/40 group-hover:bg-rose-100 dark:group-hover:bg-rose-900/60 transition">
                          {f.file_type || 'PDF'}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                            {f.file_name}
                            {f.is_primary && (
                              <span className="rounded-full bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                Chính
                              </span>
                            )}
                          </p>
                          <p
                            className="truncate text-[11px] text-slate-400 dark:text-slate-500"
                            title={f.file_path}
                          >
                            {[
                              formatFileSize(f.file_size),
                              formatDateTime(f.created_at),
                              f.file_path,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 shrink-0 self-end sm:self-auto"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PROCESSING_STYLES[f.processing_status] ?? 'border-slate-200 dark:border-[#2E3C54] bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300'}`}
                        >
                          {labelOf(
                            PROCESSING_STATUS_LABELS,
                            f.processing_status,
                          )}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              name: f.file_name,
                              url: fileUrl,
                              size: f.file_size,
                              cvId: cv.id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2E3C54] bg-slate-50 dark:bg-[#1C2638] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300 dark:hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
                          title="Xem trước tệp này"
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                          </svg>
                          Xem
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              toast.info('Đang tải tệp...')
                              const blob = await cvRepository.downloadCvFile(cv.id)
                              const blobUrl = URL.createObjectURL(blob)
                              const a = document.createElement('a')
                              a.href = blobUrl
                              a.download = f.file_name || 'cv-document'
                              document.body.appendChild(a)
                              a.click()
                              document.body.removeChild(a)
                              setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
                              toast.success('Tải tệp thành công!')
                            } catch {
                              toast.error('Không thể tải tệp CV từ máy chủ.')
                            }
                          }}
                          className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#2E3C54] bg-white dark:bg-[#1C2638] p-1 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#253248] hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                          title="Tải tệp này về máy"
                        >
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )
                })
              ) : (
                <Empty>Không có file đính kèm.</Empty>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>

      <CVFileViewerModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        fileName={previewFile?.name || ''}
        fileUrl={previewFile?.url || ''}
        fileSize={previewFile?.size}
        cvId={previewFile?.cvId || cv?.id}
      />

      <EditCandidateModal
        isOpen={isEditCandidateOpen}
        candidate={cv.candidate}
        onClose={() => setIsEditCandidateOpen(false)}
        onSuccess={handleCandidateUpdated}
      />

      <EditCvModal
        isOpen={isEditCvOpen}
        cv={cv}
        defaultTab={defaultTabEditCv}
        onClose={() => setIsEditCvOpen(false)}
        onSuccess={handleCvUpdated}
      />

      <CvOcrReviewModal
        cv={cv}
        isOpen={isOcrReviewOpen}
        onClose={() => setIsOcrReviewOpen(false)}
        onSuccess={() => {
          const updated: CVDetail = {
            ...cv,
            processing_status: 'pending',
          }
          setCurrentCv(updated)
          onUpdateCv?.(updated)
          setIsOcrReviewOpen(false)
        }}
      />

      <SendInterviewInvitationModal
        isOpen={isInvitationModalOpen}
        cv={currentCv}
        onClose={() => setIsInvitationModalOpen(false)}
        onSuccess={() => {
          if (currentCv) {
            onUpdateCv?.(currentCv)
          }
        }}
      />
    </div>
  )
}
