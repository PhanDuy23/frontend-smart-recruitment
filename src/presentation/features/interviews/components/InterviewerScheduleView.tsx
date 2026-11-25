import { useCallback, useEffect, useMemo, useState, type FC } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type AvailabilitySchedule } from '@/domain/models/Availability'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { DataTablePagination } from '@/presentation/components/table'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'

export interface InterviewerScheduleViewProps {
  cvs: CVDetail[]
  sessions: RecruitmentSession[]
  mySchedules?: AvailabilitySchedule[]
  loading?: boolean
  onRefresh: () => void
  onUpdateStatus: (cvId: string, status: CvStatus) => Promise<void>
  onDownloadCv?: (cv: CVDetail) => Promise<void>
}

type FilterTab = 'ALL' | 'TODAY' | 'UPCOMING' | 'COMPLETED'
type ViewMode = 'LIST' | 'CALENDAR'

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

function formatLocalDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  const dateObj = typeof d === 'string' ? new Date(d) : d
  if (Number.isNaN(dateObj.getTime())) return ''
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getWeekDays(refDate: Date): Date[] {
  const d = new Date(refDate)
  const day = d.getDay()
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(d)
  monday.setDate(d.getDate() + diffToMonday)
  monday.setHours(0, 0, 0, 0)

  const days: Date[] = []
  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(monday)
    nextDay.setDate(monday.getDate() + i)
    days.push(nextDay)
  }
  return days
}

const DAY_LABELS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
]

export const InterviewerScheduleView: FC<InterviewerScheduleViewProps> = ({
  cvs,
  sessions,
  mySchedules = [],
  loading = false,
  onRefresh,
  onUpdateStatus,
  onDownloadCv: _onDownloadCv,
}) => {
  // UI states
  const [viewMode, setViewMode] = useState<ViewMode>('LIST')
  const [filterTab, setFilterTab] = useState<FilterTab>('ALL')
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [statusModalCv, setStatusModalCv] = useState<CVDetail | null>(null)
  const [weekRef, setWeekRef] = useState<Date>(new Date())

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Fast session map
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessions) {
      map.set(s.id, s)
    }
    return map
  }, [sessions])

  const { user } = useAuth()

  // Match CV assigned to this interviewer by note or identity
  const isAssignedToMe = useCallback(
    (cv: CVDetail) => {
      if (!user) return true
      const note = (cv.note || '').toLowerCase()
      const myName = (user.fullname || (user as any).name || '').trim().toLowerCase()
      const myUsername = (user.username || '').trim().toLowerCase()
      const myEmail = (user.email || '').trim().toLowerCase()
      const myId = String(user.id || '').trim().toLowerCase()

      return (
        (Boolean(myName) && note.includes(myName)) ||
        (Boolean(myUsername) && note.includes(myUsername)) ||
        (Boolean(myEmail) && note.includes(myEmail)) ||
        (Boolean(myId) && note.includes(myId))
      )
    },
    [user],
  )

  // Scheduled CVs only (interviews scheduled)
  const scheduledCvs = useMemo(() => {
    return cvs.filter((c) => Boolean(c.interview_schedule))
  }, [cvs])

  const myAssignedCount = useMemo(() => {
    return scheduledCvs.filter(isAssignedToMe).length
  }, [scheduledCvs, isAssignedToMe])

  // Filter mode: if there are interviews assigned to this user, default to showing only assigned
  const [onlyMyAssigned, setOnlyMyAssigned] = useState(true)

  // Displayed CVs based on assignment toggle
  const displayedCvs = useMemo(() => {
    if (onlyMyAssigned && myAssignedCount > 0) {
      return scheduledCvs.filter(isAssignedToMe)
    }
    return scheduledCvs
  }, [scheduledCvs, onlyMyAssigned, myAssignedCount, isAssignedToMe])

  // Filtered CVs
  const filteredCvs = useMemo(() => {
    const now = new Date()
    const todayStr = formatLocalDate(now)
    const q = searchTerm.trim().toLowerCase()

    return displayedCvs.filter((cv) => {
      // Session filter
      if (selectedSessionId !== 'ALL' && cv.recruitment_session_id !== selectedSessionId) {
        return false
      }

      // Search
      if (q) {
        const name = (cv.candidate?.full_name || '').toLowerCase()
        const email = (cv.candidate?.email || '').toLowerCase()
        const phone = (cv.candidate?.phone_number || '').toLowerCase()
        const title = (cv.title || '').toLowerCase()
        if (!name.includes(q) && !email.includes(q) && !phone.includes(q) && !title.includes(q)) {
          return false
        }
      }

      // Tab filter
      const schDate = cv.interview_schedule ? formatLocalDate(cv.interview_schedule) : ''
      const statusLower = (cv.status || '').toLowerCase()

      if (filterTab === 'TODAY') {
        return schDate === todayStr
      }
      if (filterTab === 'UPCOMING') {
        return cv.interview_schedule
          ? new Date(cv.interview_schedule).getTime() > now.getTime()
          : false
      }
      if (filterTab === 'COMPLETED') {
        return (
          statusLower === 'interview_passed' ||
          statusLower === 'interview_failed' ||
          (cv.interview_schedule ? new Date(cv.interview_schedule).getTime() < now.getTime() : false)
        )
      }

      return true
    })
  }, [displayedCvs, selectedSessionId, searchTerm, filterTab])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [searchTerm, filterTab, selectedSessionId, onlyMyAssigned])

  // Paginated CVs for list view
  const paginatedCvs = useMemo(() => {
    return filteredCvs.slice((page - 1) * pageSize, page * pageSize)
  }, [filteredCvs, page, pageSize])

  // Metrics
  const metrics = useMemo(() => {
    const now = new Date()
    const todayStr = formatLocalDate(now)

    let todayCount = 0
    let upcomingCount = 0
    let completedCount = 0

    for (const c of displayedCvs) {
      const schDate = c.interview_schedule ? formatLocalDate(c.interview_schedule) : ''
      const statusLower = (c.status || '').toLowerCase()

      if (schDate === todayStr) todayCount++
      if (c.interview_schedule && new Date(c.interview_schedule).getTime() > now.getTime()) {
        upcomingCount++
      }
      if (
        statusLower === 'interview_passed' ||
        statusLower === 'interview_failed' ||
        (c.interview_schedule && new Date(c.interview_schedule).getTime() < now.getTime())
      ) {
        completedCount++
      }
    }

    return {
      total: displayedCvs.length,
      today: todayCount,
      upcoming: upcomingCount,
      completed: completedCount,
    }
  }, [displayedCvs])


  // Calendar week days
  const weekDays = useMemo(() => getWeekDays(weekRef), [weekRef])

  return (
    <div className="space-y-6">
      {/* ── Lịch phỏng vấn được giao ── */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-[#222E42] dark:bg-[#131926] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-stone-900 dark:text-white">
              Danh sách ca phỏng vấn được giao
            </h3>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {scheduledCvs.length} ứng viên
            </span>
          </div>

          {/* View Mode Toggle */}
          <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === 'LIST'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Danh sách
            </button>
            <button
              type="button"
              onClick={() => setViewMode('CALENDAR')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === 'CALENDAR'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Lịch tuần
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 dark:border-slate-800">
          {/* Session Selector */}
          <div className="flex items-center gap-2 min-w-[240px] flex-1 max-w-sm">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
              Phiên:
            </span>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="ALL">Tất cả phiên tuyển dụng ({sessions.length})</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.intake_code || s.jd_role} - {s.jd_role || 'Vị trí'}
                </option>
              ))}
            </select>
          </div>

          {/* Search Box & Controls */}
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo tên ứng viên, email, SĐT..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-8 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-slate-500">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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

            {/* Refresh Button */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 shadow-xs hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer shrink-0"
              title="Làm mới dữ liệu"
            >
              <svg
                className={`h-3.5 w-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Làm mới
            </button>
          </div>
        </div>

        {/* Status Filter Tabs (High contrast in dark mode) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterTab('ALL')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterTab === 'ALL'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-[#1A2234] dark:text-slate-200 dark:border dark:border-[#2A364F] dark:hover:bg-[#253046]'
              }`}
            >
              Tất cả ({displayedCvs.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('TODAY')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterTab === 'TODAY'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-[#1A2234] dark:text-slate-200 dark:border dark:border-[#2A364F] dark:hover:bg-[#253046]'
              }`}
            >
              Hôm nay ({metrics.today})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('UPCOMING')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterTab === 'UPCOMING'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-[#1A2234] dark:text-slate-200 dark:border dark:border-[#2A364F] dark:hover:bg-[#253046]'
              }`}
            >
              Sắp tới ({metrics.upcoming})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('COMPLETED')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterTab === 'COMPLETED'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-[#1A2234] dark:text-slate-200 dark:border dark:border-[#2A364F] dark:hover:bg-[#253046]'
              }`}
            >
              Đã hoàn thành ({metrics.completed})
            </button>
          </div>

          {/* Toggle: Chỉ lịch của tôi vs Tất cả lịch */}
          {myAssignedCount > 0 && (
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl dark:bg-[#182234]">
              <button
                type="button"
                onClick={() => setOnlyMyAssigned(true)}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                  onlyMyAssigned
                    ? 'bg-white text-emerald-700 shadow-xs dark:bg-[#131926] dark:text-emerald-400'
                    : 'text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Lịch của tôi ({myAssignedCount})
              </button>
              <button
                type="button"
                onClick={() => setOnlyMyAssigned(false)}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                  !onlyMyAssigned
                    ? 'bg-white text-emerald-700 shadow-xs dark:bg-[#131926] dark:text-emerald-400'
                    : 'text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Tất cả ({scheduledCvs.length})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── VIEW MODE 1: LIST VIEW (Clean Table, matches HR screen) ── */}
      {viewMode === 'LIST' && (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/75 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <th className="py-3.5 px-4">Ứng viên</th>
                  <th className="py-3.5 px-4">Vị trí & Phiên tuyển dụng</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4">Thời gian phỏng vấn</th>
                  <th className="py-3.5 px-4">Ghi chú</th>
                  <th className="py-3.5 px-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {filteredCvs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-stone-400 dark:text-slate-500 italic">
                      Không tìm thấy buổi phỏng vấn nào phù hợp trong bộ lọc này.
                    </td>
                  </tr>
                ) : (
                  paginatedCvs.map((cv) => {
                    const candidate = cv.candidate
                    const session = cv.recruitment_session_id
                      ? sessionMap.get(cv.recruitment_session_id)
                      : null
                    const statusLower = (cv.status || '').toLowerCase()
                    const isPassed = statusLower === 'interview_passed'
                    const isFailed = statusLower === 'interview_failed'
                    const noteText = cv.note || ''

                    return (
                      <tr
                        key={cv.id}
                        onClick={() => setSelectedCv(cv)}
                        className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40 transition group cursor-pointer"
                        title="Nhấp để xem chi tiết thông tin ứng viên và hồ sơ CV"
                      >
                        {/* 1. Candidate Info */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5">
                            <p className="font-bold text-stone-900 group-hover:text-emerald-600 dark:text-white dark:group-hover:text-emerald-400 transition-colors">
                              {candidate?.full_name || 'Ứng viên chưa đặt tên'}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 group-hover:text-stone-700 dark:text-slate-400 dark:group-hover:text-slate-300 transition-colors">
                              {candidate?.email && <span>{candidate.email}</span>}
                              {candidate?.phone_number && (
                                <span>• {candidate.phone_number}</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 2. Position & Session */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <p className="font-semibold text-stone-800 group-hover:text-emerald-600 dark:text-slate-200 dark:group-hover:text-emerald-400 transition-colors">
                              {cv.title || session?.jd_role || 'Vị trí phỏng vấn'}
                            </p>
                            {session && (
                              <span className="inline-flex items-center rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                #{session.intake_code || session.jd_role}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 3. Status Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isPassed ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Đạt phỏng vấn
                            </span>
                          ) : isFailed ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                              Không đạt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                              Đã lên lịch PV
                            </span>
                          )}
                        </td>

                        {/* 4. Scheduled Time (Only date/time, NO icon, NO "x ngày tới" relative badge) */}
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

                        {/* 5. Ghi chú (Clean text, no icon) */}
                        <td className="py-3.5 px-4 max-w-[200px]">
                          {noteText ? (
                            <p
                              className="truncate text-[11px] text-stone-600 dark:text-slate-300"
                              title={noteText}
                            >
                              {noteText}
                            </p>
                          ) : (
                            <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                              —
                            </span>
                          )}
                        </td>

                        {/* 6. Action button (Chuyển trạng thái) */}
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => setStatusModalCv(cv)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
                            title="Chuyển trạng thái"
                          >
                            <svg className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                            </svg>
                            Chuyển trạng thái
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={filteredCvs.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            label="buổi phỏng vấn"
          />
        </div>
      )}

      {/* ── VIEW MODE 2: WEEKLY CALENDAR VIEW ── */}
      {viewMode === 'CALENDAR' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926] space-y-4">
          {/* Week navigation */}
          <div className="flex items-center justify-between border-b border-stone-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-stone-800 dark:text-white">
                Tuần: {weekDays[0].toLocaleDateString('vi-VN')} – {weekDays[6].toLocaleDateString('vi-VN')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const prev = new Date(weekRef)
                  prev.setDate(prev.getDate() - 7)
                  setWeekRef(prev)
                }}
                className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-xs font-bold hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
              >
                ← Tuần trước
              </button>
              <button
                type="button"
                onClick={() => setWeekRef(new Date())}
                className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-xs font-bold hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = new Date(weekRef)
                  next.setDate(next.getDate() + 7)
                  setWeekRef(next)
                }}
                className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-xs font-bold hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
              >
                Tuần sau →
              </button>
            </div>
          </div>

          {/* 7 Columns Day Grid */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {weekDays.map((day, dayIndex) => {
              const dateStr = formatLocalDate(day)
              const isToday = formatLocalDate(new Date()) === dateStr

              // Find interviews on this day
              const dayInterviews = displayedCvs.filter(
                (c) => c.interview_schedule && formatLocalDate(c.interview_schedule) === dateStr,
              )

              // Find availability slots on this day
              const dayAvailSlots: { start_time: string; end_time: string }[] = []
              for (const sch of mySchedules) {
                for (const sl of sch.slots || []) {
                  if (sl.slot_date === dateStr) {
                    dayAvailSlots.push({
                      start_time: sl.start_time.slice(0, 5),
                      end_time: sl.end_time.slice(0, 5),
                    })
                  }
                }
              }

              return (
                <div
                  key={dateStr}
                  className={`rounded-2xl border p-3 flex flex-col min-h-[220px] transition ${
                    isToday
                      ? 'border-emerald-500 bg-emerald-50/20 dark:border-emerald-500/60 dark:bg-emerald-950/20 shadow-xs'
                      : 'border-stone-200 bg-stone-50/50 dark:border-slate-800 dark:bg-slate-800/20'
                  }`}
                >
                  {/* Column Day Header */}
                  <div className="border-b border-stone-200/60 pb-2 mb-2 dark:border-slate-700/60">
                    <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                      {DAY_LABELS[dayIndex]}
                    </p>
                    <p
                      className={`text-sm font-bold ${
                        isToday
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-800 dark:text-slate-200'
                      }`}
                    >
                      {day.getDate()}/{day.getMonth() + 1}
                    </p>
                  </div>

                  {/* Body Slots */}
                  <div className="flex-1 space-y-2 overflow-y-auto">
                    {/* Interview appointments */}
                    {dayInterviews.map((c) => {
                      const timeStr = c.interview_schedule
                        ? new Date(c.interview_schedule).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''
                      return (
                        <div
                          key={c.id}
                          onClick={() => setSelectedCv(c)}
                          className="p-2 rounded-xl border border-sky-300 bg-sky-50 dark:border-sky-900/60 dark:bg-sky-950/40 text-xs shadow-2xs hover:shadow-xs transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-sky-800 dark:text-sky-300">
                            <span>{timeStr}</span>
                          </div>
                          <p className="mt-1 font-bold text-stone-900 dark:text-white truncate">
                            {c.candidate?.full_name || 'Ứng viên'}
                          </p>
                          <p className="text-[10px] text-stone-500 dark:text-slate-400 truncate">
                            {c.title || 'Phỏng vấn'}
                          </p>
                        </div>
                      )
                    })}

                    {/* Declared Availability Slots */}
                    {dayAvailSlots.map((sl, sIdx) => (
                      <div
                        key={sIdx}
                        className="p-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/60 text-[10px] font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-center justify-between"
                      >
                        <span>{sl.start_time} - {sl.end_time}</span>
                        <span className="text-[9px] text-emerald-600">Giờ rảnh</span>
                      </div>
                    ))}

                    {dayInterviews.length === 0 && dayAvailSlots.length === 0 && (
                      <p className="text-[11px] text-stone-400 italic text-center pt-6">
                        Trống
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── CV Detail Modal ── */}
      {selectedCv && (
        <CVDetailModal
          isOpen={true}
          cv={selectedCv}
          onClose={() => setSelectedCv(null)}
          headerActions={
            <button
              type="button"
              onClick={() => setStatusModalCv(selectedCv)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
              title="Chuyển trạng thái hồ sơ"
            >
              <svg
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5"
                />
              </svg>
              Chuyển trạng thái
            </button>
          }
          onUpdateCv={(updated) => {
            if (updated.status && updated.status !== selectedCv.status) {
              onUpdateStatus(selectedCv.id, updated.status as CvStatus)
            }
            setSelectedCv(updated)
          }}
        />
      )}

      {/* ── Change CV Status Modal ── */}
      <ChangeCvStatusModal
        isOpen={Boolean(statusModalCv)}
        cvs={statusModalCv ? [statusModalCv] : []}
        onClose={() => setStatusModalCv(null)}
        onSuccess={onRefresh}
        onCustomUpdate={onUpdateStatus}
      />
    </div>
  )
}
