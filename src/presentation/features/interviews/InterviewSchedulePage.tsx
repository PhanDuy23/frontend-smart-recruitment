// Trang quản lý và xếp lịch phỏng vấn theo phiên và vai trò.
import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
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
import {
  InterviewFilterControlsBar,
  type InterviewStatusValue,
} from './components/InterviewFilterControlsBar'
import { InterviewCandidatesTable } from './components/InterviewCandidatesTable'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import { getRolePermissions } from '@/shared/permissions'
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
    return cv.note?.trim() ? 'INTERVIEWED' : 'SCHEDULED'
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

  const perms = getRolePermissions(user?.role)
  const {
    isAdmin,
    isInterviewer,
    isHiringManager,
    isHr: isRegularHr,
    canManageSchedules: canManageSchedule,
  } = perms
  const isReadOnlyCv = isHiringManager

  const queryClient = useQueryClient()

  // State
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [statusFilters, setStatusFilters] = useState<InterviewStatusValue[]>(
    () => (isHiringManager ? ['INTERVIEWED'] : ['WAITING_SCHEDULE']),
  )
  const [searchTerm, setSearchTerm] = useState('')

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.interviewList(),
    enabled: !isAdmin,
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
  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data])

  const visibleSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (s.status !== 'OPEN') return false
      if (!isRegularHr || !user?.id) return true
      return !s.assigned_hr_id || s.assigned_hr_id === user.id
    })
  }, [isRegularHr, sessions, user?.id])

  useEffect(() => {
    if (
      sessionsQuery.isSuccess &&
      selectedSessionId &&
      selectedSessionId !== 'ALL' &&
      !visibleSessions.some((s) => s.id === selectedSessionId)
    ) {
      setSelectedSessionId('ALL')
    }
  }, [sessionsQuery.isSuccess, selectedSessionId, visibleSessions])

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
      const statuses = [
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

  const cvs = useMemo(
    () => (isInterviewer || selectedSessionId ? (cvsQuery.data ?? []) : []),
    [isInterviewer, selectedSessionId, cvsQuery.data],
  )
  const loading =
    !isAdmin &&
    ((isRegularHr && sessionsQuery.isLoading) ||
      ((isInterviewer || Boolean(selectedSessionId)) && cvsQuery.isLoading))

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
  const [updatingStatusCvId, setUpdatingStatusCvId] = useState<string | null>(null)

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Fast map of session id -> session
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of visibleSessions) {
      map.set(s.id, s)
    }
    return map
  }, [visibleSessions])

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
    if (!cv.interview_schedule) {
      toast.error('Ứng viên chưa được đặt lịch phỏng vấn.')
      return
    }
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

  // Filtered list — strictly OPEN sessions and passed-CV candidates
  const filteredCvs = useMemo(() => {
    if (!sessionsQuery.isSuccess) return []
    const q = searchTerm.trim().toLowerCase()
    return cvs.filter((cv) => {
      if (
        !cv.recruitment_session_id ||
        !sessionMap.has(cv.recruitment_session_id)
      ) {
        return false
      }
      const cvStatus = (cv.status || '').toUpperCase()
      if (
        cvStatus !== 'CV_PASSED' &&
        cvStatus !== 'INTERVIEW_PASSED' &&
        cvStatus !== 'INTERVIEW_FAILED' &&
        cvStatus !== 'HIRED'
      ) {
        return false
      }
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
      if (statusFilters.length === 0) return true
      const cat = getCandidateInterviewCategory(cv)
      return statusFilters.includes(cat)
    })
  }, [
    cvs,
    searchTerm,
    statusFilters,
    sessionMap,
    isRegularHr,
    sessionsQuery.isSuccess,
  ])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilters, selectedSessionId])

  // Paginated list
  const paginatedCvs = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredCvs.slice(start, start + pageSize)
  }, [filteredCvs, page, pageSize])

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
        sessions={visibleSessions}
        selectedSessionId={selectedSessionId}
        statusFilters={statusFilters}
        searchTerm={searchTerm}
        loading={loading}
        onChangeSessionId={setSelectedSessionId}
        onChangeStatusFilters={setStatusFilters}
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
          setStatusFilters([])
        }}
        onSelectCv={setSelectedCv}
        onScheduleCv={setSchedulingCv}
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
        sessionMap={sessionMap}
        otherBookedCvs={cvs}
        isOpen={Boolean(schedulingCv)}
        onClose={() => setSchedulingCv(null)}
        onSuccess={handleScheduleSuccess}
      />

      {/* ── CV Full Detail Modal ── */}
      <CVDetailModal
        cv={selectedCv}
        session={
          selectedCv?.recruitment_session_id
            ? sessionMap.get(selectedCv.recruitment_session_id) || null
            : null
        }
        isOpen={Boolean(selectedCv)}
        statusStage="interview"
        readOnly={isReadOnlyCv}
        canEditEvaluation={false}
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
                const isScheduled = Boolean(selectedCv.interview_schedule)
                const hasEvaluation = Boolean(selectedCv.note?.trim())
                const statusLower = (selectedCv.status || '').toLowerCase()
                const isDecided =
                  statusLower === 'interview_passed' ||
                  statusLower === 'interview_failed' ||
                  statusLower === 'hired'
                const canDecide = isScheduled && hasEvaluation && !isDecided
                const isUpdatingRow = updatingStatusCvId === selectedCv.id
                const decisionTitle = (nextLabel: string) =>
                  isDecided
                    ? 'Ứng viên đã có kết quả phỏng vấn'
                    : !isScheduled
                      ? 'Ứng viên chưa được đặt lịch phỏng vấn'
                      : hasEvaluation
                        ? `Chuyển trạng thái sang ${nextLabel}`
                        : 'Cần có đánh giá phỏng vấn trước khi chuyển trạng thái'
                return (
                  <>
                    <button
                      type="button"
                      disabled={!canDecide || isUpdatingRow}
                      onClick={() =>
                        void handleDirectInterviewDecision(
                          selectedCv,
                          'INTERVIEW_PASSED',
                        )
                      }
                      title={decisionTitle('Đạt phỏng vấn')}
                      className="inline-flex h-9 items-center rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Đạt
                    </button>
                    <button
                      type="button"
                      disabled={!canDecide || isUpdatingRow}
                      onClick={() =>
                        void handleDirectInterviewDecision(
                          selectedCv,
                          'INTERVIEW_FAILED',
                        )
                      }
                      title={decisionTitle('Không đạt phỏng vấn')}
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
      />
    </div>
  )
}
