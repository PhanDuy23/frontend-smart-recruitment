// Modal xem chi tiết hồ sơ CV, chấm điểm AI, đổi trạng thái và gửi email.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { getCvFileQueryOptions } from '../cvFileCache'
import { getRolePermissions } from '@/shared/permissions'
import {
  getCvLevelLabel,
  isSoftSkillType,
  type Candidate,
  type CVDetail,
  type CvStatus,
} from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  STATUS_LABELS,
  getDisplayCvScore,
  resolveCvPositionLabel,
  shouldShowCvInterviewEvaluation,
} from '../cvHelpers'
import { formatIntakeCodeDisplay } from '@/presentation/features/recruitment-sessions/helpers'
import { getPipelineToneClass } from '@/presentation/features/recruitment-sessions/components/sessionCvBadges'
import { MenuSelect } from '@/presentation/features/cv/components/filter/CvFilterPrimitives'
import { EditCandidateModal } from './EditCandidateModal'
import { EditCvModal } from './EditCvModal'
import { CvOcrReviewModal } from './CvOcrReviewModal'
import { ExtLink, Icon } from './detail/CvDetailPrimitives'
import { CvOverviewTab } from './detail/CvOverviewTab'
import { CvScoringTab } from './detail/CvScoringTab'
import { CvExperienceTab } from './detail/CvExperienceEducationTabs'
import { CvFilesTab, CvProjectsTab } from './detail/CvProjectsCertsFilesTabs'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  getAvailableCvStatuses,
  type CvStatusStage,
} from '@/presentation/components/modal/ChangeCvStatusModal'
import { normalizeNullableText } from '@/shared/helpers'
import { toast } from 'sonner'

interface CVDetailModalProps {
  cv: CVDetail | null
  session?: RecruitmentSession | null
  isOpen: boolean
  onClose: () => void
  onApprove?: (cv: CVDetail) => void
  onReject?: (cv: CVDetail) => void
  onSendEmail?: (cv: CVDetail) => void
  screeningResult?: 'PENDING' | 'PASSED' | 'REJECTED' | null
  onUpdateCv?: (updatedCv: CVDetail) => void
  headerActions?: ReactNode
  readOnly?: boolean
  statusStage?: CvStatusStage
  canEditEvaluation?: boolean
  canChangeStatus?: boolean
}

type TabKey =
  | 'overview'
  | 'scoring'
  | 'experience'
  | 'projects'
  | 'files'

// ── Component ────────────────────────────────────────────────────────────────
export default function CVDetailModal({
  cv: initialCv,
  session,
  isOpen,
  onClose,
  onApprove,
  onReject,
  onSendEmail,
  screeningResult,
  onUpdateCv,
  headerActions,
  readOnly = false,
  statusStage,
  canEditEvaluation,
  canChangeStatus,
}: CVDetailModalProps) {
  const { cvRepository } = useRepository()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const perms = getRolePermissions(user?.role)
  const isInterviewerRole = perms.isInterviewer
  const isSessionClosed = session?.status === 'CLOSED'
  const isReadOnly = readOnly || perms.isHiringManager || isSessionClosed
  const allowChangeStatus =
    !isSessionClosed && (canChangeStatus ?? !isReadOnly)
  const [currentCv, setCurrentCv] = useState<CVDetail | null>(initialCv)

  // Prefetch CV file Blob into TanStack Query cache when detail modal opens
  const prefetchCvId = currentCv?.id
  const hasPreviewableFile = Boolean(
    currentCv?.primary_file || (currentCv?.files && currentCv.files.length > 0),
  )
  useEffect(() => {
    if (!isOpen || !prefetchCvId || !hasPreviewableFile) return
    void queryClient.prefetchQuery(
      getCvFileQueryOptions(prefetchCvId, cvRepository),
    )
  }, [isOpen, prefetchCvId, hasPreviewableFile, queryClient, cvRepository])
  const allowEditEvaluation = Boolean(
    currentCv?.interview_schedule && (canEditEvaluation ?? isInterviewerRole),
  )
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const showScoringTab = Boolean(
    currentCv &&
      (session ||
        getDisplayCvScore(currentCv) !== null ||
        currentCv.score),
  )
  const visibleTabOrder = useMemo<TabKey[]>(() => {
    const keys: TabKey[] = ['overview']
    if (showScoringTab) keys.push('scoring')
    keys.push('experience', 'projects', 'files')
    return keys
  }, [showScoringTab])
  const paneRefs = useRef<(HTMLDivElement | null)[]>([])
  const isTransitioningRef = useRef(false)
  const cvDetailStatusAnchorRef = useRef<HTMLDivElement>(null)

  const switchTab = useCallback(
    (targetTab: TabKey) => {
      if (isTransitioningRef.current || targetTab === activeTab) return

      const targetIdx = visibleTabOrder.indexOf(targetTab)
      if (targetIdx < 0) return

      isTransitioningRef.current = true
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
    [activeTab, visibleTabOrder],
  )

  const handleScoringHydrated = useCallback((fresh: CVDetail) => {
    setCurrentCv((prev) =>
      prev
        ? {
            ...prev,
            score: fresh.score ?? prev.score,
            final_score: fresh.final_score ?? prev.final_score,
            _hydratedFull: fresh._hydratedFull ?? prev._hydratedFull,
          }
        : fresh,
    )
  }, [])

  const registerPaneRef = useCallback(
    (key: TabKey) => (el: HTMLDivElement | null) => {
      const idx = visibleTabOrder.indexOf(key)
      if (idx >= 0) paneRefs.current[idx] = el
    },
    [visibleTabOrder],
  )

  // Edit Modals
  const [isEditCandidateOpen, setIsEditCandidateOpen] = useState(false)
  const [isEditCvOpen, setIsEditCvOpen] = useState(false)
  const [defaultTabEditCv, setDefaultTabEditCv] = useState<'general' | 'skills' | 'languages'>('general')
  const [isOcrReviewOpen, setIsOcrReviewOpen] = useState(false)
  const [isLoadingFresh, setIsLoadingFresh] = useState(false)

  const [isEditingNote, setIsEditingNote] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [isSavingNote, setIsSavingNote] = useState(false)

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
    if (!visibleTabOrder.includes(activeTab)) {
      setActiveTab('overview')
    }
  }, [visibleTabOrder, activeTab])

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
    if (!cv.interview_schedule) {
      toast.error('Chỉ được đánh giá ứng viên đã được đặt lịch phỏng vấn.')
      return
    }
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
    if (!cv.interview_schedule) {
      toast.error('Chỉ được đánh giá ứng viên đã được đặt lịch phỏng vấn.')
      return
    }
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
  const detailStatusMenuOptions: CvStatus[] =
    availableTargetStatuses.length > 0
      ? availableTargetStatuses
      : [normalizedStatus]
  const technicalSkills = skills.filter((s) => !isSoftSkillType(s.skill_type))
  const softSkills = skills.filter((s) => isSoftSkillType(s.skill_type))
  const cvLevelLabel = getCvLevelLabel(cv) || session?.jd_level || null
  const positionLabel = resolveCvPositionLabel(
    cv.title,
    candidate.full_name,
    session?.jd_role,
  )
  const isSessionScreening = Boolean(onApprove || onReject)
  const inSessionWorkspace = Boolean(session)
  const displayScore = getDisplayCvScore(cv)
  const showInterviewEvaluation =
    statusStage === 'interview' ||
    statusStage === 'offer' ||
    shouldShowCvInterviewEvaluation(cv.status)

  const tabs: Array<{
    key: TabKey
    label: string
    count?: number
    scoreBadge?: string
  }> = [
    { key: 'overview', label: 'Tổng quan' },
    ...(showScoringTab
      ? [
          {
            key: 'scoring' as const,
            label: 'Chấm điểm',
            scoreBadge:
              displayScore !== null
                ? String(displayScore)
                : undefined,
          },
        ]
      : []),
    {
      key: 'experience',
      label: 'Kinh nghiệm',
      count: workExperiences.length,
    },
    { key: 'projects', label: 'Dự án', count: projects.length },
    { key: 'files', label: 'Tệp CV', count: files.length },
  ]

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-detail-title"
      className={
        inSessionWorkspace
          ? 'rs-cv-detail-backdrop fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:p-6'
      }
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div
        className={
          inSessionWorkspace
            ? 'rs-cv-detail-dialog relative z-10 flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden'
            : 'relative z-10 flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white font-sans shadow-2xl animate-in zoom-in-95 duration-200 dark:border-[#222E42] dark:bg-[#0B0F17] dark:text-slate-100'
        }
      >
        {/* ── Header ── */}
        <div
          className={
            inSessionWorkspace
              ? 'rs-cv-detail-header relative border-b px-6 pt-5 sm:px-8'
              : 'relative border-b border-stone-200 bg-gradient-to-b from-stone-50 to-white px-6 pt-5 sm:px-8 dark:border-[#222E42] dark:from-[#131926] dark:to-[#0B0F17]'
          }
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="min-w-0 space-y-1">
                <div
                  className={
                    inSessionWorkspace
                      ? 'rs-cv-detail-header-identity'
                      : 'flex flex-wrap items-center gap-2'
                  }
                >
                  <h2
                    id="cv-detail-title"
                    className={
                      inSessionWorkspace
                        ? 'rs-cv-detail-header-name'
                        : 'text-xl font-bold tracking-tight text-stone-900 sm:text-2xl dark:text-white'
                    }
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
                  {inSessionWorkspace ? (
                    <>
                      <span className="rs-cv-detail-header-sep" aria-hidden>
                        ·
                      </span>
                      <span className="rs-cv-detail-header-title">
                        {positionLabel || 'Chưa cập nhật vị trí'}
                      </span>
                      {session ? (
                        <code
                          className="rs-card-code rs-cv-detail-header-code"
                          title={session.jd_role || undefined}
                        >
                          {formatIntakeCodeDisplay(session.intake_code)}
                        </code>
                      ) : null}
                      {cvLevelLabel ? (
                        <span className="rs-cv-detail-header-level">
                          {cvLevelLabel}
                        </span>
                      ) : null}
                    </>
                  ) : null}
                </div>

                {!inSessionWorkspace ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-stone-600 dark:text-slate-300">
                      {positionLabel || 'Chưa cập nhật vị trí ứng tuyển'}
                    </p>
                    {session && (
                      <code
                        className="rs-card-code text-[11px]"
                        title={session.jd_role || undefined}
                      >
                        {formatIntakeCodeDisplay(session.intake_code)}
                      </code>
                    )}
                    {cvLevelLabel && (
                      <span className="inline-flex items-center rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {cvLevelLabel}
                      </span>
                    )}
                  </div>
                ) : null}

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
                  <span className="inline-flex items-center gap-1.5">
                    <Icon d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    {normalizeNullableText(candidate.address) || 'Không có địa chỉ'}
                  </span>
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

                      {inSessionWorkspace ? (
                        <div
                          ref={cvDetailStatusAnchorRef}
                          className="rs-cv-detail-status-wrap"
                        >
                          <span className="rs-cv-detail-status-label">
                            Trạng thái
                          </span>
                          <div className="rs-cv-detail-status-field">
                            <MenuSelect
                              id={`cv-detail-status-${cv.id}`}
                              value={normalizedStatus}
                              options={detailStatusMenuOptions}
                              labels={STATUS_LABELS}
                              disabled={isUpdatingStatus}
                              usePortal
                              portalAnchorRef={cvDetailStatusAnchorRef}
                              ariaLabel="Cập nhật trạng thái hồ sơ"
                              className="rs-cv-detail-status-menu"
                              triggerClassName={`rs-cv-detail-status-trigger rs-cv-detail-status-trigger--segment ${getPipelineToneClass(normalizedStatus)}`}
                              menuClassName="rs-cv-detail-status-dropdown"
                              onChange={(st) => void handleStatusChange(st)}
                            />
                          </div>
                        </div>
                      ) : (
                        <MenuSelect
                          id={`cv-detail-status-${cv.id}`}
                          value={normalizedStatus}
                          options={detailStatusMenuOptions}
                          labels={STATUS_LABELS}
                          disabled={isUpdatingStatus}
                          usePortal
                          ariaLabel="Cập nhật trạng thái hồ sơ"
                          className="rs-cv-detail-status-menu rs-cv-detail-status-menu--standalone min-w-[200px]"
                          triggerClassName="rs-cv-detail-status-trigger rs-cv-detail-status-trigger--standalone"
                          menuClassName="rs-cv-detail-status-dropdown"
                          onChange={(st) => void handleStatusChange(st)}
                        />
                      )}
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
                {t.scoreBadge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-bold tabular-nums ${activeTab === t.key ? 'bg-emerald-600 text-white dark:bg-emerald-500' : 'bg-stone-100 text-stone-500 dark:bg-[#1C2638] dark:text-slate-400'}`}
                  >
                    {t.scoreBadge}
                  </span>
                )}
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
              transform: `translate3d(-${Math.max(0, visibleTabOrder.indexOf(activeTab)) * 100}%, 0, 0)`,
            }}
          >
            {visibleTabOrder.map((tabKey) => (
              <div
                key={tabKey}
                ref={registerPaneRef(tabKey)}
                className={`cv-tab-pane p-6 sm:p-8${tabKey === 'files' ? ' !flex flex-col overflow-hidden !p-4 sm:!p-5' : ''}`}
                aria-hidden={activeTab !== tabKey}
              >
                {tabKey === 'overview' ? (
                  <CvOverviewTab
                    cv={cv}
                    candidate={candidate}
                    technicalSkills={technicalSkills}
                    softSkills={softSkills}
                    languages={languages}
                    educations={educations}
                    certificates={certificates}
                    cvLevelLabel={cvLevelLabel}
                    isReadOnly={isReadOnly}
                    showInterviewEvaluation={showInterviewEvaluation}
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
                ) : null}
                {tabKey === 'scoring' ? (
                  <CvScoringTab
                    cv={cv}
                    isActive={activeTab === 'scoring'}
                    onHydrated={handleScoringHydrated}
                  />
                ) : null}
                {tabKey === 'experience' ? (
                  <CvExperienceTab
                    workExperiences={workExperiences}
                    expandedExpIds={expandedExpIds}
                    onToggleExp={toggleExp}
                  />
                ) : null}
                {tabKey === 'projects' ? (
                  <CvProjectsTab
                    projects={projects}
                    expandedProjectIds={expandedProjectIds}
                    onToggleProject={toggleProject}
                  />
                ) : null}
                {tabKey === 'files' ? (
                  <CvFilesTab cvId={cv.id} files={files} />
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>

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
    </div>,
    document.body,
  )
}
