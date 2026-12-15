import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import {
  getCvLevelLabel,
  type CVDetail,
  type CvStatus,
} from '@/domain/models/CV'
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
import { InterviewModeBadge } from './components/InterviewModeBadge'
import { DataTablePagination } from '@/presentation/components/table'
import { SendInterviewInvitationModal } from './components/SendInterviewInvitationModal'
import { toast } from 'sonner'
import { Roles } from '@/shared/enums/Roles'
import '@/presentation/features/recruitment-sessions/sessions.css'

// ── Types & Helpers ──────────────────────────────────────────────────────────

type StatusTab =
  | 'ALL'
  | 'PENDING_APPROVAL'
  | 'WAITING_SCHEDULE'
  | 'SCHEDULED'
  | 'INTERVIEWED'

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

function formatScheduleFull(isoDate: string): string {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return 'Thời gian không hợp lệ'
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${hours}:${minutes} - ${day}/${month}/${year}`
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
    queryKey: ['interview-sessions'],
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
    queryKey: ['my-availability-schedules'],
    enabled: !isAdmin,
    queryFn: ({ signal }) => availabilityRepository.listMine(1, 100, signal),
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })
  const mySchedules = availabilityQuery.data ?? []

  const cvQueryKey = useMemo(
    () =>
      [
        Endpoints.CV.FILTER,
        'interview-schedule',
        isInterviewer ? 'interviewer' : selectedSessionId,
      ] as const,
    [isInterviewer, selectedSessionId],
  )

  const cvsQuery = useQuery({
    queryKey: cvQueryKey,
    enabled: !isAdmin && (isInterviewer || Boolean(selectedSessionId)),
    placeholderData: keepPreviousData,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    queryFn: async ({ signal }) => {
      const client = HttpClient.getAxiosInstance()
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

      const firstRes = await client.post<{
        success: boolean
        data: CVDetail[]
        pagination?: { total?: number }
      }>(Endpoints.CV.FILTER, basePayload, { signal })

      const allLoadedCvs: CVDetail[] = [...(firstRes.data?.data || [])]
      const total = firstRes.data?.pagination?.total ?? allLoadedCvs.length

      if (total > 100) {
        const totalPages = Math.min(Math.ceil(total / 100), 5)
        const extraPages = Array.from(
          { length: totalPages - 1 },
          (_, idx) => idx + 2,
        )
        const rest = await Promise.all(
          extraPages.map((p) =>
            client
              .post<{ success: boolean; data: CVDetail[] }>(
                Endpoints.CV.FILTER,
                { ...basePayload, page: p },
                { signal },
              )
              .catch(() => null),
          ),
        )
        for (const res of rest) {
          for (const item of res?.data?.data || []) {
            allLoadedCvs.push(item)
          }
        }
      }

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
      const err: any = cvsQuery.error
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.error?.message ||
        err?.message ||
        'Không thể tải danh sách lịch phỏng vấn.'
      toast.error(msg)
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
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.error?.message ||
          'Không thể cập nhật trạng thái hồ sơ.',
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
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể tải tệp CV.')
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
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mb-6 dark:border-[#222E42] dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Session Selector */}
          <div className="flex items-center gap-2 min-w-[240px] flex-1 max-w-sm">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
              Phiên:
            </span>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              style={{ colorScheme: 'dark' }}
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer"
            >
              <option value="" className="bg-white text-stone-500 dark:bg-[#131926] dark:text-slate-400">
                -- Chọn phiên tuyển dụng --
              </option>
              <option value="ALL" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Tất cả phiên tuyển dụng ({sessions.length})
              </option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id} className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                  #{s.intake_code || s.jd_role} - {s.jd_role || 'Vị trí'} (
                  {s.status === 'OPEN' ? 'Mở' : 'Đóng'})
                </option>
              ))}
            </select>
          </div>

          {/* Status Select Filter (như phiên) */}
          <div className="flex items-center gap-2 min-w-[200px] flex-1 max-w-xs">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
              Trạng thái:
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusTab)}
              disabled={!selectedSessionId}
              style={{ colorScheme: 'dark' }}
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="ALL" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Tất cả trạng thái {selectedSessionId ? `(${metrics.total})` : ''}
              </option>
              <option value="PENDING_APPROVAL" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Chờ duyệt {selectedSessionId ? `(${metrics.pendingApproval})` : ''}
              </option>
              <option value="WAITING_SCHEDULE" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Chờ đặt lịch {selectedSessionId ? `(${metrics.waitingSchedule})` : ''}
              </option>
              <option value="SCHEDULED" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Đã đặt lịch {selectedSessionId ? `(${metrics.scheduled})` : ''}
              </option>
              <option value="INTERVIEWED" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Đã phỏng vấn {selectedSessionId ? `(${metrics.interviewed})` : ''}
              </option>
            </select>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              disabled={!selectedSessionId}
              placeholder="Tìm theo tên, email, SĐT, vị trí..."
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-slate-500">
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
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            )}
          </div>

          {/* Refresh Action */}
          <button
            type="button"
            onClick={handleRefresh}
            className="rs-btn rs-btn-secondary shrink-0"
            title="Tải lại danh sách"
          >
            <svg
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* ── Candidates Table / Content ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-stone-500 dark:text-slate-400">
            Đang tải...
          </p>
        </div>
      ) : !selectedSessionId ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            📋
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-800 dark:text-white">
            Chọn phiên tuyển dụng
          </h3>
          <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-slate-400">
            Chọn phiên ở trên để xem lịch phỏng vấn.
          </p>
        </div>
      ) : filteredCvs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-2xl dark:bg-slate-800">
            📅
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-800 dark:text-white">
            {cvs.length === 0
              ? 'Chưa có ứng viên vào vòng phỏng vấn'
              : 'Không có ứng viên phù hợp'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-stone-500 dark:text-slate-400">
            {cvs.length === 0
              ? 'Duyệt hồ sơ từ trang Quản lý phiên tuyển dụng để xếp lịch.'
              : 'Thử từ khóa khác hoặc đổi trạng thái.'}
          </p>
          {cvs.length === 0 ? (
            <Link
              to="/recruitment-sessions"
              className="rs-btn rs-btn-primary mt-5"
              style={{ fontSize: '12px', padding: '8px 16px' }}
            >
              Tới Quản lý phiên tuyển dụng
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('')
                setStatusFilter('ALL')
              }}
              className="rs-btn rs-btn-secondary mt-4"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-900 dark:border-slate-800 dark:bg-slate-800/40 dark:text-white">
                  <th className="py-3 px-4">Ứng viên</th>
                  <th className="py-3 px-4">Vị trí & Phiên tuyển dụng</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thời gian phỏng vấn</th>
                  <th className="py-3 px-4">Hình thức</th>
                  <th className="py-3 px-4">Đánh giá</th>
                  <th className="py-3 px-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {paginatedCvs.map((cv) => {
                  const candidate = cv.candidate
                  const session = cv.recruitment_session_id
                    ? sessionMap.get(cv.recruitment_session_id)
                    : null
                  const sessionLabel = session
                    ? `#${session.intake_code || session.jd_role || 'Phiên'}`
                    : null

                  const statusLower = (cv.status || '').toLowerCase()
                  const isPassed = statusLower === 'interview_passed'

                  const category = getCandidateInterviewCategory(cv)

                  return (
                    <tr
                      key={cv.id}
                      className="transition-colors hover:bg-stone-50/80 dark:hover:bg-slate-800/30"
                    >
                      {/* 1. Candidate Info (Click to view candidate info and CV) */}
                      <td
                        className="py-3.5 px-4 cursor-pointer group/cand"
                        onClick={() => setSelectedCv(cv)}
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-stone-900 group-hover/cand:text-emerald-600 dark:text-white dark:group-hover/cand:text-emerald-400 text-left truncate block transition-colors">
                            {candidate?.full_name || 'Ứng viên'}
                          </span>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 group-hover/cand:text-stone-700 dark:text-slate-400 dark:group-hover/cand:text-slate-300 transition-colors">
                            {candidate?.email && <span>{candidate.email}</span>}
                            {candidate?.phone_number && (
                              <span>• {candidate.phone_number}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Position & Session (Click to view candidate info and CV) */}
                      <td
                        className="py-3.5 px-4 cursor-pointer group/pos"
                        onClick={() => setSelectedCv(cv)}
                      >
                        <div className="space-y-1">
                          <p className="font-semibold text-stone-800 group-hover/pos:text-emerald-600 dark:text-slate-200 dark:group-hover/pos:text-emerald-400 transition-colors">
                            {cv.title || 'Vị trí chưa cập nhật'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {sessionLabel && (
                              <span
                                className="inline-flex items-center rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                title={session?.jd_role || undefined}
                              >
                                {sessionLabel}
                              </span>
                            )}
                            {getCvLevelLabel(cv) && (
                              <span className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                                {getCvLevelLabel(cv)}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 3. Status Badge (Chờ duyệt, Chờ đặt lịch, Đã đặt lịch, Đã phỏng vấn) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {category === 'INTERVIEWED' ? (
                          isPassed ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Đạt phỏng vấn
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                              Không đạt
                            </span>
                          )
                        ) : category === 'SCHEDULED' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                            Đã đặt lịch
                          </span>
                        ) : category === 'WAITING_SCHEDULE' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            Chờ đặt lịch
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                            Chờ duyệt
                          </span>
                        )}
                      </td>

                      {/* 4. Scheduled Time */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {cv.interview_schedule ? (
                          <span className="text-xs font-semibold text-stone-900 dark:text-white">
                            {formatScheduleFull(cv.interview_schedule)}
                          </span>
                        ) : (
                          <span className="text-[11px] italic text-stone-400 dark:text-slate-500">
                            Chưa có lịch hẹn
                          </span>
                        )}
                      </td>

                      {/* 5. Hình thức phỏng vấn */}
                      <td className="py-3.5 px-4">
                        <InterviewModeBadge
                          mode={cv.interview_mode}
                          location={cv.interview_location}
                        />
                      </td>

                      {/* 5. Đánh giá phỏng vấn */}
                      <td className="py-3.5 px-4 max-w-[220px]">
                        {cv.note ? (
                          <p
                            className="truncate text-[11px] text-stone-600 dark:text-slate-300"
                            title={cv.note}
                          >
                            {cv.note}
                          </p>
                        ) : (
                          <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                            Chưa có đánh giá
                          </span>
                        )}
                      </td>

                      {/* 6. Actions by actor: HR chỉ đặt lịch; HM đánh giá + Đạt PV / Không đạt PV khi đã có đánh giá */}
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canManageSchedule && (
                            <button
                              type="button"
                              onClick={() => setSchedulingCv(cv)}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                              title={
                                cv.interview_schedule
                                  ? 'Đổi lịch phỏng vấn'
                                  : 'Đặt lịch phỏng vấn'
                              }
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
                            const hasEvaluation = Boolean(cv.note?.trim())
                            const isUpdatingRow = updatingStatusCvId === cv.id
                            const isRowPassed = statusLower === 'interview_passed'
                            const isRowFailed = statusLower === 'interview_failed'
                            return (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEvaluatingCv(cv)}
                                  className="inline-flex items-center rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                                  title={
                                    hasEvaluation
                                      ? 'Cập nhật đánh giá phỏng vấn'
                                      : 'Điền đánh giá phỏng vấn'
                                  }
                                >
                                  {hasEvaluation ? 'Sửa đánh giá' : 'Đánh giá'}
                                </button>
                                <button
                                  type="button"
                                  disabled={!hasEvaluation || isUpdatingRow}
                                  onClick={() =>
                                    void handleDirectInterviewDecision(
                                      cv,
                                      'INTERVIEW_PASSED',
                                    )
                                  }
                                  title={
                                    hasEvaluation
                                      ? 'Chuyển trạng thái sang Đạt phỏng vấn'
                                      : 'Cần có đánh giá phỏng vấn trước khi chuyển trạng thái'
                                  }
                                  className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isRowPassed
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                                  }`}
                                >
                                  Đạt
                                </button>
                                <button
                                  type="button"
                                  disabled={!hasEvaluation || isUpdatingRow}
                                  onClick={() =>
                                    void handleDirectInterviewDecision(
                                      cv,
                                      'INTERVIEW_FAILED',
                                    )
                                  }
                                  title={
                                    hasEvaluation
                                      ? 'Chuyển trạng thái sang Không đạt phỏng vấn'
                                      : 'Cần có đánh giá phỏng vấn trước khi chuyển trạng thái'
                                  }
                                  className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isRowFailed
                                      ? 'border-rose-600 bg-rose-600 text-white'
                                      : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50'
                                  }`}
                                >
                                  Trượt
                                </button>
                              </>
                            )
                          })()}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={filteredCvs.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            label="ứng viên"
          />
        </div>
      )}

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
