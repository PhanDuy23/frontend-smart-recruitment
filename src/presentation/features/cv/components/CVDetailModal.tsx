import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  getCvLevelLabel,
  isSoftSkillType,
  type Candidate,
  type CVDetail,
  type CvStatus,
} from '@/domain/models/CV'
import {
  STATUS_LABELS,
  formatDateTime,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from '../cvHelpers'
import CVFileViewerModal from './CVFileViewerModal'
import { EditCandidateModal } from './EditCandidateModal'
import { EditCvModal } from './EditCvModal'
import { CvOcrReviewModal } from './CvOcrReviewModal'
import {
  EditIconButton,
  ExtLink,
  Icon,
} from './detail/CvDetailPrimitives'
import { CvOverviewTab } from './detail/CvOverviewTab'
import {
  CvEducationTab,
  CvExperienceTab,
} from './detail/CvExperienceEducationTabs'
import {
  CvCertificatesTab,
  CvFilesTab,
  CvProjectsTab,
} from './detail/CvProjectsCertsFilesTabs'
import { SendInterviewInvitationModal } from '@/presentation/features/interviews/components/SendInterviewInvitationModal'
import { useRepository } from '@/di/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  getAvailableCvStatuses,
  type CvStatusStage,
} from '@/presentation/components/modal/ChangeCvStatusModal'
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
  statusStage?: CvStatusStage
  canEditEvaluation?: boolean
  canChangeStatus?: boolean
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
  statusStage,
  canEditEvaluation,
  canChangeStatus,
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
  const allowEditEvaluation = canEditEvaluation ?? !isReadOnly
  const allowChangeStatus = canChangeStatus ?? !isReadOnly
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

  // Accordion expand state for Experience & Projects tabs (collapsed by default)
  const [expandedExpIds, setExpandedExpIds] = useState<Set<string>>(
    () => new Set(),
  )
  const [expandedProjectIds, setExpandedProjectIds] = useState<Set<string>>(
    () => new Set(),
  )

  const toggleExp = (id: string) => {
    setExpandedExpIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleProject = (id: string) => {
    setExpandedProjectIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  useEffect(() => {
    setCurrentCv(initialCv)
    setNoteText(initialCv?.note || '')
    setIsEditingNote(false)
    setScheduleInput(toDatetimeLocalValue(initialCv?.interview_schedule))
    setIsEditingSchedule(false)
  }, [initialCv])

  // Auto-fetch fresh full CV detail when modal is opened (skip if already hydrated by Phase 2)
  useEffect(() => {
    if (!isOpen || !initialCv?.id || initialCv._hydratedFull) return
    let isMounted = true
    setIsLoadingFresh(true)
    cvRepository
      .getCvDetail(initialCv.id)
      .then((fresh) => {
        if (isMounted && fresh) {
          setCurrentCv({
            ...fresh,
            jd_match: fresh.jd_match ?? initialCv.jd_match ?? null,
            final_score: fresh.final_score ?? initialCv.final_score ?? null,
            score: fresh.score ?? initialCv.score ?? null,
          })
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
      setExpandedExpIds(new Set())
      setExpandedProjectIds(new Set())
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
        clean ? 'Đã lưu đánh giá phỏng vấn!' : 'Đã xóa đánh giá phỏng vấn.',
      )
      onUpdateCv?.(nextCv)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể lưu đánh giá.',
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
      toast.success('Đã xóa đánh giá phỏng vấn thành công!')
      onUpdateCv?.(nextCv)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể xóa đánh giá.',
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
  const skills = cv.skills ?? []
  const workExperiences = cv.work_experiences ?? []
  const educations = cv.educations ?? []
  const projects = cv.projects ?? []
  const certificates = cv.certificates ?? []
  const files = cv.files ?? []
  const languages = cv.languages ?? []
  const normalizedStatus = (cv.status || 'DRAFT').toUpperCase() as CvStatus
  const availableTargetStatuses = getAvailableCvStatuses(cv, statusStage)
  const technicalSkills = skills.filter((s) => !isSoftSkillType(s.skill_type))
  const softSkills = skills.filter((s) => isSoftSkillType(s.skill_type))
  const cvLevelLabel = getCvLevelLabel(cv)
  const isSessionScreening = Boolean(onApprove || onReject)

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = [
    { key: 'overview', label: 'Tổng quan' },
    {
      key: 'experience',
      label: 'Kinh nghiệm',
      count: workExperiences.length,
    },
    { key: 'education', label: 'Học vấn', count: educations.length },
    { key: 'projects', label: 'Dự án', count: projects.length },
    { key: 'certificates', label: 'Chứng chỉ', count: certificates.length },
    { key: 'files', label: 'Tệp CV', count: files.length },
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
            <div className="min-w-0 flex-1">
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

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {/* Compact Interview Schedule in Header (Hidden in session screening context) */}
              {!isSessionScreening && (
                <div className="rounded-xl border border-teal-200/80 bg-teal-50/40 dark:border-teal-900/50 dark:bg-teal-950/25 px-3 py-1.5 flex items-center gap-2.5">
                  {isEditingSchedule ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="datetime-local"
                        value={scheduleInput}
                        onChange={(e) => setScheduleInput(e.target.value)}
                        aria-label="Chọn ngày và giờ phỏng vấn"
                        className="text-xs rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2 py-1 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 font-medium"
                      />
                      <button
                        type="button"
                        onClick={handleScheduleSubmit}
                        disabled={isSavingSchedule}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-teal-600 hover:bg-teal-700 text-white transition cursor-pointer disabled:opacity-50"
                      >
                        {isSavingSchedule ? '...' : 'Lưu'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setScheduleInput(
                            toDatetimeLocalValue(cv.interview_schedule),
                          )
                          setIsEditingSchedule(false)
                        }}
                        disabled={isSavingSchedule}
                        className="px-2 py-1 rounded-lg text-[11px] text-slate-500 hover:bg-slate-200/60 dark:hover:bg-[#1E2638] transition cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-100/90 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
                        <svg
                          className="w-3.5 h-3.5"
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
                      <div className="min-w-0 leading-tight">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                          Lịch hẹn phỏng vấn
                        </p>
                        {cv.interview_schedule ? (
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {formatDateTime(cv.interview_schedule)}
                          </p>
                        ) : (
                          <p className="text-xs italic text-slate-400 dark:text-slate-500 whitespace-nowrap">
                            Chưa đặt lịch
                          </p>
                        )}
                      </div>
                      {!isReadOnly && (
                        <div className="flex items-center gap-1 pl-1 border-l border-teal-200/70 dark:border-teal-800/50">
                          {cv.interview_schedule && (
                            <>
                              <button
                                type="button"
                                onClick={() => setIsInvitationModalOpen(true)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-100/70 dark:text-emerald-400 dark:hover:bg-emerald-900/40 transition cursor-pointer"
                                title="Gửi thư mời phỏng vấn qua Gmail"
                                aria-label="Gửi thư mời phỏng vấn qua Gmail"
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
                                    d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
                                  />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveSchedule(null)}
                                disabled={isSavingSchedule}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-100/70 dark:text-rose-400 dark:hover:bg-rose-900/40 transition cursor-pointer disabled:opacity-40"
                                title="Hủy lịch phỏng vấn"
                                aria-label="Hủy lịch phỏng vấn"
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
                                    d="M6 18L18 6M6 6l12 12"
                                  />
                                </svg>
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
                            title={
                              cv.interview_schedule
                                ? 'Đổi lịch phỏng vấn'
                                : 'Đặt lịch phỏng vấn'
                            }
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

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
                      ) : allowChangeStatus ? (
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
                  ) : allowChangeStatus ? (
                    /* Independent CV Hub / Interview Pipeline controls */
                    <>
                      {(normalizedStatus === 'CV_FAILED' ||
                        normalizedStatus === 'INTERVIEW_FAILED') && (
                        <button
                          type="button"
                          disabled={isUpdatingStatus}
                          onClick={() => handleStatusChange('ACTIVE')}
                          className="inline-flex h-9 items-center gap-1 px-3 rounded-xl text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200 hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-300 dark:border-[#2E3C54] transition cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Khôi phục trạng thái hồ sơ về hoạt động"
                        >
                          ↩ Khôi phục hồ sơ
                        </button>
                      )}

                      {/* Status manual dropdown selector */}
                      <div className="relative">
                        <select
                          value={normalizedStatus}
                          disabled={isUpdatingStatus}
                          onChange={(e) =>
                            handleStatusChange(e.target.value as CvStatus)
                          }
                          aria-label="Cập nhật trạng thái hồ sơ"
                          className="h-9 appearance-none rounded-xl border border-stone-200 bg-white py-1 pl-3 pr-8 text-xs font-semibold text-stone-700 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {!availableTargetStatuses.includes(normalizedStatus) && (
                            <option value={normalizedStatus} disabled hidden>
                              Trạng thái: {STATUS_LABELS[normalizedStatus] || normalizedStatus}
                            </option>
                          )}
                          {availableTargetStatuses.map((st) => (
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
                  <strong>Cần duyệt OCR:</strong> Kiểm tra lại văn bản trích xuất từ bản scan trước khi bóc tách.
                </span>
              </div>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => setIsOcrReviewOpen(true)}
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
              <CvOverviewTab
                cv={cv}
                candidate={candidate}
                technicalSkills={technicalSkills}
                softSkills={softSkills}
                languages={languages}
                cvLevelLabel={cvLevelLabel}
                isReadOnly={isReadOnly}
                allowEditEvaluation={allowEditEvaluation}
                isEditingNote={isEditingNote}
                noteText={noteText}
                isSavingNote={isSavingNote}
                onSetIsEditingNote={setIsEditingNote}
                onChangeNoteText={setNoteText}
                onSaveNote={handleSaveNote}
                onDeleteNote={handleDeleteNote}
                onOpenEditCv={(defaultTab) => {
                  setDefaultTabEditCv(defaultTab)
                  setIsEditCvOpen(true)
                }}
                onOpenEditCandidate={() => setIsEditCandidateOpen(true)}
              />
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
              <CvExperienceTab
                workExperiences={workExperiences}
                expandedExpIds={expandedExpIds}
                onToggleExp={toggleExp}
              />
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
              <CvEducationTab educations={educations} />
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
              <CvProjectsTab
                projects={projects}
                expandedProjectIds={expandedProjectIds}
                onToggleProject={toggleProject}
              />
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
              <CvCertificatesTab certificates={certificates} />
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
              <CvFilesTab
                cvId={cv.id}
                files={files}
                onPreviewFile={setPreviewFile}
                onDownloadFile={cvRepository.downloadCvFile}
              />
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
