import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { cvApi } from '@/infrastructure/services/cvApi'
import { queryKeys } from '@/shared/queryKeys'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
  invalidateCvListCaches,
} from '@/presentation/features/cv/cvQueryCache'
import { WeeklyScheduleCalendarModal } from './components/WeeklyScheduleCalendarModal'
import { InterviewerScheduleView } from './components/InterviewerScheduleView'
import { InterviewEvaluationModal } from './components/InterviewEvaluationModal'
import {
  InterviewFilterControlsBar,
  type InterviewStatusTab as StatusTab,
} from './components/InterviewFilterControlsBar'
import { InterviewCandidatesTable } from './components/InterviewCandidatesTable'
import { SendInterviewInvitationModal } from './components/SendInterviewInvitationModal'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import { Roles } from '@/shared/enums/Roles'
import '@/presentation/features/recruitment-sessions/sessions.css'

// ── Types & Helpers ──────────────────────────────────────────────────────────

export function getCandidateInterviewCategory(
  cv: CVDetail,
): 'PENDING_APPROVAL' | 'WAITING_SCHEDULE' | 'SCHEDULED' | 'INTERVIEWED' {
  const s = (cv.status || '').toUpperCase()
  if (s === 'INTERVIEW_PASSED' || s === 'INTERVIEW_FAILED' || s === 'HIRED') {
    return 'INTERVIEWED'
  }
  if (cv.interview_schedule) {
    return 'SCHEDULED'
  }
  if (s === 'CV_PASSED') {
    return 'WAITING_SCHEDULE'
  }
  return 'PENDING_APPROVAL'
}

// ── Main Page Component ──────────────────────────────────────────────────────

export default function InterviewSchedulePage() {
  const { recruitmentSessionRepository, cvRepository, availabilityRepository } = useRepository()
  const { user } = useAuth()

  const roleName = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const isAdmin =
    roleName === 'admin' ||
    user?.role?.id === Roles.ADMIN ||
    roleName.includes('admin') ||
    roleName.includes('quản trị')
  const isInterviewer =
    roleName === 'technical_interviewer' ||
    roleName === 'interviewer' ||
    roleName.includes('interviewer') ||
    roleName.includes('phỏng vấn')
  const isHrManager =
    roleName === 'hr_manager' ||
    roleName.includes('hr_manager') ||
    roleName.includes('trưởng phòng')
  const isHiringManager =
    roleName === 'hiring_manager' || roleName.includes('hiring_manager')
  const isHr =
    roleName === 'hr' ||
    roleName.includes('hr') ||
    roleName.includes('nhân sự')
  const canManageSchedule =
    (isHr || isHrManager || isAdmin) && !isHiringManager && !isInterviewer
  const isReadOnlyCv = isHiringManager

  const queryClient = useQueryClient()

  // State
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<StatusTab>('WAITING_SCHEDULE')
  const [searchTerm, setSearchTerm] = useState('')

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.interviewList(),
    enabled: !isAdmin && !isInterviewer,
    queryFn: async ({ signal }) => {
      const res = await recruitmentSessionRepository.list(
        { page: 1, page_size: 100 },
        signal,
      )
      return res.items || []
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })
  const sessions = sessionsQuery.data ?? []

  const availabilityQuery = useQuery({
    queryKey: queryKeys.availability.mine(),
    enabled: !isAdmin,
    queryFn: ({ signal }) => availabilityRepository.listMine(1, 100, signal),
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })
  const mySchedules = availabilityQuery.data ?? []

  const cvQueryKey = useMemo(
    () =>
      queryKeys.cvs.interviewSchedule(
        isInterviewer ? 'interviewer' : selectedSessionId,
      ),
    [isInterviewer, selectedSessionId],
  )

  const cvsQuery = useQuery({
    queryKey: cvQueryKey,
    enabled: !isAdmin && (isInterviewer || Boolean(selectedSessionId)),
    placeholderData: keepPreviousData,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    queryFn: async ({ signal }) => {
      const statuses = isInterviewer
        ? ['CV_PASSED', 'INTERVIEW_PASSED', 'INTERVIEW_FAILED', 'HIRED']
        : [
            'DRAFT',
            'ACTIVE',
            'CV_PASSED',
            'INTERVIEW_PASSED',
            'INTERVIEW_FAILED',
            'HIRED',
          ]

      const basePayload: Record<string, unknown> = {
        page: 1,
        page_size: 100,
        expand: 'basic',
        cv: { statuses },
        sort: { field: 'created_at', order: 'desc' },
      }
      if (!isInterviewer && selectedSessionId !== 'ALL') {
        basePayload.recruitment_session_id = selectedSessionId
      }

      const allLoadedCvs = await cvApi.filterAllPages(basePayload, signal)

      const uniqueCvsMap = new Map<string, CVDetail>()
      for (const c of allLoadedCvs) {
        if (
          !c.recruitment_session_id &&
          !isInterviewer &&
          selectedSessionId !== 'ALL'
        ) {
          c.recruitment_session_id = selectedSessionId
        }
        if (
          (c.status || '').toUpperCase() !== 'ARCHIVED' &&
          !uniqueCvsMap.has(c.id)
        ) {
          uniqueCvsMap.set(c.id, c)
        }
      }

      return Array.from(uniqueCvsMap.values())
    },
  })

  const cvs = isInterviewer || selectedSessionId ? (cvsQuery.data ?? []) : []
  const loading =
    !isAdmin &&
    (isInterviewer || Boolean(selectedSessionId)) &&
    cvsQuery.isLoading

  useEffect(() => {
    if (cvsQuery.isError) {
      toast.error(
        extractApiErrorMessage(
          cvsQuery.error,
          'Không thể tải danh sách lịch phỏng vấn.',
        ),
      )
    }
  }, [cvsQuery.isError, cvsQuery.error])

  // Action modals
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [schedulingCv, setSchedulingCv] = useState<CVDetail | null>(null)
  const [evaluatingCv, setEvaluatingCv] = useState<CVDetail | null>(null)
  const [updatingStatusCvId, setUpdatingStatusCvId] = useState<string | null>(null)
  const [invitationModalCv, setInvitationModalCv] = useState<CVDetail | null>(null)

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Fast map of session id -> session
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessions) {
      map.set(s.id, s)
    }
    return map
  }, [sessions])

  // Handlers
  const handleRefresh = () => {
    toast.info('Đang làm mới danh sách phỏng vấn...')
    void sessionsQuery.refetch()
    void availabilityQuery.refetch()
    if (isInterviewer || selectedSessionId) {
      void cvsQuery.refetch()
    }
  }

  const updateCachedCvs = (updater: (prev: CVDetail[]) => CVDetail[]) => {
    queryClient.setQueryData<CVDetail[]>(cvQueryKey, (prev) =>
      updater(prev ?? []),
    )
    invalidateCvListCaches(queryClient, {
      skipKey: cvQueryKey,
      refetchType: 'none',
    })
  }

  const handleScheduleSuccess = (
    cvId: string,
    isoString: string | null,
    note?: string,
    scheduleMeta?: {
      interview_mode?: string | null
      interview_location?: string | null
    },
  ) => {
    const patchCv = (item: CVDetail): CVDetail => ({
      ...item,
      interview_schedule: isoString,
      interview_mode:
        scheduleMeta && 'interview_mode' in scheduleMeta
          ? scheduleMeta.interview_mode
          : isoString === null
            ? null
            : item.interview_mode,
      interview_location:
        scheduleMeta && 'interview_location' in scheduleMeta
          ? scheduleMeta.interview_location
          : isoString === null
            ? null
            : item.interview_location,
      status:
        isoString &&
          (item.status || '').toUpperCase() !== 'INTERVIEW_PASSED' &&
          (item.status || '').toUpperCase() !== 'INTERVIEW_FAILED' &&
          (item.status || '').toUpperCase() !== 'HIRED'
          ? 'CV_PASSED'
          : item.status,
      note: note !== undefined ? note : item.note,
    })

    updateCachedCvs((prev) =>
      prev.map((item) => (item.id === cvId ? patchCv(item) : item)),
    )
    setSelectedCv((prev) =>
      prev && prev.id === cvId ? patchCv(prev) : prev,
    )
    setSchedulingCv((prev) => {
      if (!prev || prev.id !== cvId) return prev
      return isoString === null ? null : patchCv(prev)
    })
  }

  const handleUpdateStatus = async (cvId: string, status: CvStatus) => {
    await cvRepository.updateCvStatus(cvId, status)
    updateCachedCvs((prev) =>
      prev.map((item) => (item.id === cvId ? { ...item, status } : item)),
    )
    setSelectedCv((prev) =>
      prev && prev.id === cvId ? { ...prev, status } : prev,
    )
  }

  const handleEvaluationSaved = (cvId: string, evaluation: string | null) => {
    updateCachedCvs((prev) =>
      prev.map((item) =>
        item.id === cvId ? { ...item, note: evaluation } : item,
      ),
    )
    setSelectedCv((prev) =>
      prev && prev.id === cvId ? { ...prev, note: evaluation } : prev,
    )
  }

  const handleDirectInterviewDecision = async (
    cv: CVDetail,
    targetStatus: 'INTERVIEW_PASSED' | 'INTERVIEW_FAILED',
  ) => {
    if (!cv.note?.trim()) {
      toast.error('Cần có đánh giá phỏng vấn trước khi chuyển trạng thái.')
      return
    }
    setUpdatingStatusCvId(cv.id)
    try {
      await handleUpdateStatus(cv.id, targetStatus)
      toast.success(
        targetStatus === 'INTERVIEW_PASSED'
          ? 'Đã chuyển trạng thái sang Đạt phỏng vấn!'
          : 'Đã chuyển trạng thái sang Không đạt phỏng vấn!',
      )
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể cập nhật trạng thái hồ sơ.'),
      )
    } finally {
      setUpdatingStatusCvId(null)
    }
  }

  const handleDownloadCv = async (cv: CVDetail) => {
    try {
      const blob = await cvRepository.downloadCvFile(cv.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const safeName = (cv.candidate?.full_name || 'ung-vien')
        .replace(/[^\p{L}\p{N}\-_.]/gu, '_')
        .slice(0, 60)
      a.download = `CV-${safeName}.pdf`
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(
        `Đã tải tệp CV của "${cv.candidate?.full_name || 'Ứng viên'}"!`,
      )
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Không thể tải tệp CV.'))
    }
  }

  // Filtered list
  const filteredCvs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return cvs.filter((cv) => {
      // Search by candidate name, contact, position, and session
      if (q) {
        const name = (cv.candidate?.full_name || '').toLowerCase()
        const email = (cv.candidate?.email || '').toLowerCase()
        const phone = (cv.candidate?.phone_number || '').toLowerCase()
        const title = (cv.title || '').toLowerCase()
        const session = cv.recruitment_session_id
          ? sessionMap.get(cv.recruitment_session_id)
          : null
        const sessionRole = (session?.jd_role || '').toLowerCase()
        const sessionCode = (session?.intake_code || '').toLowerCase()
        if (
          !name.includes(q) &&
          !email.includes(q) &&
          !phone.includes(q) &&
          !title.includes(q) &&
          !sessionRole.includes(q) &&
          !sessionCode.includes(q)
        ) {
          return false
        }
      }

      // Status Tab filter: Chờ duyệt, chờ đặt lịch, đã đặt lịch, đã phỏng vấn
      if (statusFilter === 'ALL') return true
      const cat = getCandidateInterviewCategory(cv)
      return cat === statusFilter
    })
  }, [cvs, searchTerm, statusFilter, sessionMap])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilter, selectedSessionId])

  // Paginated list
  const paginatedCvs = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredCvs.slice(start, start + pageSize)
  }, [filteredCvs, page, pageSize])

  // Metrics based on the 4 pipeline stages
  const metrics = useMemo(() => {
    let pendingApproval = 0
    let waitingSchedule = 0
    let scheduled = 0
    let interviewed = 0

    for (const c of cvs) {
      const cat = getCandidateInterviewCategory(c)
      if (cat === 'PENDING_APPROVAL') pendingApproval++
      else if (cat === 'WAITING_SCHEDULE') waitingSchedule++
      else if (cat === 'SCHEDULED') scheduled++
      else if (cat === 'INTERVIEWED') interviewed++
    }

    return {
      total: cvs.length,
      pendingApproval,
      waitingSchedule,
      scheduled,
      interviewed,
    }
  }, [cvs])

  // ── Render for Admin: Không có quyền truy cập lịch phỏng vấn ──
  if (isAdmin) {
    return (
      <div className="rs-page">
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <h2 className="text-lg font-bold text-stone-800 dark:text-slate-100">
            Không có quyền truy cập
          </h2>
          <p className="mt-2 text-sm text-stone-500 dark:text-slate-400">
            Quản trị viên không có quyền truy cập chức năng lịch phỏng vấn.
          </p>
          <div className="mt-4">
            <Link
              to="/dashboard"
              search={{ section: 'overview' }}
              className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-xl text-white bg-emerald-600 hover:bg-emerald-700 transition"
            >
              Về bảng điều khiển
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ── Render for Interviewer (Technical Interviewer) ──
  if (isInterviewer) {
    return (
      <div className="rs-page">
        <InterviewerScheduleView
          cvs={cvs}
          sessions={sessions}
          mySchedules={mySchedules}
          loading={loading}
          onRefresh={handleRefresh}
          onUpdateStatus={handleUpdateStatus}
          onUpdateNote={handleEvaluationSaved}
          onDownloadCv={handleDownloadCv}
        />
      </div>
    )
  }

  // ── Render for HR / HR Manager (Candidate Coordination View) ──
  return (
    <div className="rs-page">
      {/* ── Filter Controls Bar ── */}
      <InterviewFilterControlsBar
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        statusFilter={statusFilter}
        searchTerm={searchTerm}
        loading={loading}
        metrics={metrics}
        onChangeSessionId={setSelectedSessionId}
        onChangeStatusFilter={setStatusFilter}
        onChangeSearchTerm={setSearchTerm}
        onRefresh={handleRefresh}
      />

      {/* ── Candidates Table / Content ── */}
      <InterviewCandidatesTable
        loading={loading}
        selectedSessionId={selectedSessionId}
        cvs={cvs}
        filteredCvs={filteredCvs}
        paginatedCvs={paginatedCvs}
        sessionMap={sessionMap}
        canManageSchedule={canManageSchedule}
        isHiringManager={isHiringManager}
        updatingStatusCvId={updatingStatusCvId}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onResetFilters={() => {
          setSearchTerm('')
          setStatusFilter('ALL')
        }}
        onSelectCv={setSelectedCv}
        onScheduleCv={setSchedulingCv}
        onEvaluateCv={setEvaluatingCv}
        onDirectInterviewDecision={handleDirectInterviewDecision}
      />

      {/* ── Weekly Schedule Calendar Modal (7 days/grid matching screenshot) ── */}
      <WeeklyScheduleCalendarModal
        cv={schedulingCv}
        session={
          schedulingCv?.recruitment_session_id
            ? sessionMap.get(schedulingCv.recruitment_session_id) || null
            : null
        }
        otherBookedCvs={cvs}
        isOpen={Boolean(schedulingCv)}
        onClose={() => setSchedulingCv(null)}
        onSuccess={handleScheduleSuccess}
        onOpenInvitationEmail={(updatedCv) => {
          setInvitationModalCv(updatedCv)
        }}
      />

      {/* ── CV Full Detail Modal ── */}
      <CVDetailModal
        cv={selectedCv}
        isOpen={Boolean(selectedCv)}
        statusStage="interview"
        readOnly={isReadOnlyCv}
        canEditEvaluation={isHiringManager}
        canChangeStatus={false}
        onClose={() => setSelectedCv(null)}
        headerActions={
          selectedCv ? (
            <div className="flex items-center gap-1.5">
              {canManageSchedule && (
                <button
                  type="button"
                  onClick={() => setSchedulingCv(selectedCv)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                  title={selectedCv.interview_schedule ? 'Đổi lịch phỏng vấn' : 'Đặt lịch phỏng vấn'}
                  aria-label={selectedCv.interview_schedule ? 'Đổi lịch phỏng vấn' : 'Đặt lịch phỏng vấn'}
                >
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
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </button>
              )}

              {isHiringManager && (() => {
                const hasEvaluation = Boolean(selectedCv.note?.trim())
                const isUpdatingRow = updatingStatusCvId === selectedCv.id
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => setEvaluatingCv(selectedCv)}
                      className="inline-flex h-9 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition cursor-pointer"
                    >
                      {hasEvaluation ? 'Sửa đánh giá' : 'Đánh giá'}
                    </button>
                    <button
                      type="button"
                      disabled={!hasEvaluation || isUpdatingRow}
                      onClick={() =>
                        void handleDirectInterviewDecision(
                          selectedCv,
                          'INTERVIEW_PASSED',
                        )
                      }
                      title={
                        hasEvaluation
                          ? 'Chuyển trạng thái sang Đạt phỏng vấn'
                          : 'Cần có đánh giá phỏng vấn trước khi chuyển trạng thái'
                      }
                      className="inline-flex h-9 items-center rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Đạt
                    </button>
                    <button
                      type="button"
                      disabled={!hasEvaluation || isUpdatingRow}
                      onClick={() =>
                        void handleDirectInterviewDecision(
                          selectedCv,
                          'INTERVIEW_FAILED',
                        )
                      }
                      title={
                        hasEvaluation
                          ? 'Chuyển trạng thái sang Không đạt phỏng vấn'
                          : 'Cần có đánh giá phỏng vấn trước khi chuyển trạng thái'
                      }
                      className="inline-flex h-9 items-center rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-300 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Trượt
                    </button>
                  </>
                )
              })()}
            </div>
          ) : undefined
        }
        onUpdateCv={(updated) => {
          setSelectedCv(updated)
          updateCachedCvs((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          )
        }}
        onOpenScheduleModal={
          canManageSchedule ? (cv) => setSchedulingCv(cv) : undefined
        }
      />

      {/* ── Interview Evaluation Modal ── */}
      <InterviewEvaluationModal
        isOpen={Boolean(evaluatingCv)}
        cv={evaluatingCv}
        onClose={() => setEvaluatingCv(null)}
        onSaved={handleEvaluationSaved}
      />

      {/* ── Send Interview Invitation Email Modal ── */}
      <SendInterviewInvitationModal
        isOpen={Boolean(invitationModalCv)}
        cv={invitationModalCv}
        onClose={() => setInvitationModalCv(null)}
        onSuccess={() => {
          void cvsQuery.refetch()
        }}
      />
    </div>
  )
}
