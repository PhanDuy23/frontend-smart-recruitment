import { useCallback, useMemo, useState, type FC } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type AvailabilitySchedule } from '@/domain/models/Availability'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { CreateAvailabilityModal } from './CreateAvailabilityModal'
import { toast } from 'sonner'

export interface InterviewerScheduleViewProps {
  cvs: CVDetail[]
  sessions: RecruitmentSession[]
  mySchedules?: AvailabilitySchedule[]
  loading?: boolean
  showAvailabilitySection?: boolean
  onRefresh: () => void
  onUpdateStatus: (cvId: string, status: CvStatus) => Promise<void>
  onDownloadCv: (cv: CVDetail) => Promise<void>
}

type FilterTab = 'ALL' | 'TODAY' | 'UPCOMING' | 'COMPLETED'
type ViewMode = 'LIST' | 'CALENDAR'

function formatScheduleFull(isoDate: string): string {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return 'Thời gian không hợp lệ'
  const days = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ]
  const dayName = days[d.getDay()]
  const timeStr = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const dateStr = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  return `${timeStr} - ${dayName}, ${dateStr}`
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

function formatAvailDate(isoDate: string): string {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return isoDate
  const dayNames = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
  const dayName = dayNames[d.getDay()]
  const dateStr = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  return `${dayName}, ${dateStr}`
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
  showAvailabilitySection = false,
  onRefresh,
  onUpdateStatus,
  onDownloadCv,
}) => {
  const { availabilityRepository } = useRepository()

  // UI states
  const [viewMode, setViewMode] = useState<ViewMode>('LIST')
  const [filterTab, setFilterTab] = useState<FilterTab>('ALL')
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null)
  const [isDownloading, setIsDownloading] = useState<string | null>(null)
  const [isCreateAvailModalOpen, setIsCreateAvailModalOpen] = useState(false)
  const [isAvailabilityCollapsed, setIsAvailabilityCollapsed] = useState(false)
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(null)
  const [weekRef, setWeekRef] = useState<Date>(new Date())

  // Delete schedule handler
  const handleDeleteSchedule = async (id: string, name: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa gói lịch rảnh "${name}"?`)) {
      return
    }
    setDeletingScheduleId(id)
    try {
      await availabilityRepository.delete(id)
      toast.success('Đã xóa khung giờ rảnh thành công!')
      onRefresh()
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể xóa khung giờ rảnh.')
    } finally {
      setDeletingScheduleId(null)
    }
  }

  // Total slots count
  const totalSlotsCount = useMemo(() => {
    let count = 0
    for (const s of mySchedules) {
      count += (s.slots || []).length
    }
    return count
  }, [mySchedules])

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

  // Handle status update
  const handleUpdate = async (cvId: string, status: CvStatus) => {
    setIsUpdatingStatus(cvId)
    try {
      await onUpdateStatus(cvId, status)
    } finally {
      setIsUpdatingStatus(null)
    }
  }

  // Handle download
  const handleDownload = async (cv: CVDetail) => {
    setIsDownloading(cv.id)
    try {
      await onDownloadCv(cv)
    } finally {
      setIsDownloading(null)
    }
  }

  // Calendar week days
  const weekDays = useMemo(() => getWeekDays(weekRef), [weekRef])

  return (
    <div className="space-y-6">
      {/* ── Section 1: Khung giờ rảnh (Availability) ── */}
      {showAvailabilitySection && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                Khung giờ rảnh của tôi (Availability)
              </h3>
              <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                {mySchedules.length} gói ({totalSlotsCount} slot)
              </span>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              HR sẽ căn cứ vào các khung giờ này để ghép ứng viên và sắp ca phỏng vấn phù hợp.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCreateAvailModalOpen(true)}
              className="inline-flex items-center justify-center rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-100 dark:border-purple-800/50 dark:bg-purple-950/40 dark:text-purple-300 dark:hover:bg-purple-900/50 transition cursor-pointer"
            >
              Thêm ca rảnh (Preset)
            </button>
            <button
              type="button"
              onClick={() => setIsAvailabilityCollapsed(!isAvailabilityCollapsed)}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-slate-800 dark:hover:text-stone-200 transition cursor-pointer"
              title={isAvailabilityCollapsed ? 'Mở rộng khung giờ rảnh' : 'Thu gọn'}
            >
              <svg
                className={`h-4 w-4 transform transition-transform ${isAvailabilityCollapsed ? '-rotate-90' : 'rotate-0'}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </div>

        {!isAvailabilityCollapsed && (
          <div className="mt-4">
            {mySchedules.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-200 py-8 px-4 text-center dark:border-slate-800">
                <p className="text-sm font-semibold text-stone-700 dark:text-slate-200">
                  Bạn chưa đăng ký khung giờ rảnh nào
                </p>
                <p className="text-xs text-stone-500 dark:text-slate-400 max-w-md mt-1 mb-3">
                  Đăng ký ca rảnh nhanh theo preset (Sáng 8-12h, Chiều 13:30-17:30, Tối hoặc cả tuần) để HR căn cứ xếp lịch phỏng vấn tối ưu.
                </p>
                <button
                  type="button"
                  onClick={() => setIsCreateAvailModalOpen(true)}
                  className="inline-flex items-center justify-center rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-500 transition cursor-pointer"
                >
                  Đăng ký giờ rảnh ngay
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {mySchedules.map((schedule) => (
                  <div
                    key={schedule.id}
                    className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/50 p-3.5 hover:border-purple-200 hover:bg-purple-50/10 transition dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-purple-800"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-stone-900 dark:text-white">
                            {schedule.name}
                          </h4>
                          <p className="text-[11px] text-stone-500 dark:text-slate-400">
                            {schedule.description || `${(schedule.slots || []).length} khung giờ khả dụng`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(schedule.id, schedule.name)}
                          disabled={deletingScheduleId === schedule.id}
                          className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition cursor-pointer"
                          title="Xóa gói lịch rảnh"
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>

                      {/* Slots list */}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {schedule.slots.map((slot, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 rounded-md border border-purple-200/70 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-700 dark:border-purple-800/50 dark:bg-purple-950/30 dark:text-purple-300"
                          >
                            <span>
                              {formatAvailDate(slot.slot_date)}:
                            </span>
                            <span className="font-bold">
                              {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {schedule.description && (
                      <p className="mt-2 text-[11px] text-stone-500 italic dark:text-slate-400 truncate">
                        Ghi chú: {schedule.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* ── Section 2: Lịch phỏng vấn được giao ── */}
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

            {/* Quick Register Availability Button */}
            {showAvailabilitySection && (
              <button
                type="button"
                onClick={() => setIsCreateAvailModalOpen(true)}
                className="inline-flex items-center justify-center rounded-xl bg-purple-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-500 transition cursor-pointer shrink-0"
              >
                Đăng ký giờ rảnh
              </button>
            )}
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
                  filteredCvs.map((cv) => {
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
                        className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40 transition group"
                      >
                        {/* 1. Candidate Info (Clickable, NO avatar) */}
                        <td
                          className="py-3.5 px-4 cursor-pointer group/cand"
                          onClick={() => setSelectedCv(cv)}
                          title="Nhấp để xem chi tiết thông tin ứng viên và hồ sơ CV"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-stone-900 group-hover/cand:text-emerald-600 dark:text-white dark:group-hover/cand:text-emerald-400 transition-colors">
                              {candidate?.full_name || 'Ứng viên chưa đặt tên'}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 group-hover/cand:text-stone-700 dark:text-slate-400 dark:group-hover/cand:text-slate-300 transition-colors">
                              {candidate?.email && <span>{candidate.email}</span>}
                              {candidate?.phone_number && (
                                <span>• {candidate.phone_number}</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 2. Position & Session (Clickable) */}
                        <td
                          className="py-3.5 px-4 cursor-pointer group/pos"
                          onClick={() => setSelectedCv(cv)}
                          title="Nhấp để xem chi tiết thông tin ứng viên và hồ sơ CV"
                        >
                          <div className="space-y-1">
                            <p className="font-semibold text-stone-800 group-hover/pos:text-emerald-600 dark:text-slate-200 dark:group-hover/pos:text-emerald-400 transition-colors">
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

                        {/* 6. Action buttons (Duyệt, Từ chối, Tải CV - NO Xem CV, NO icons) */}
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            {!isPassed && !isFailed ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isUpdatingStatus === cv.id}
                                  onClick={() => handleUpdate(cv.id, 'interview_passed')}
                                  className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/40 transition cursor-pointer disabled:opacity-50"
                                  title="Đánh dấu đạt phỏng vấn"
                                >
                                  Duyệt
                                </button>
                                <button
                                  type="button"
                                  disabled={isUpdatingStatus === cv.id}
                                  onClick={() => handleUpdate(cv.id, 'interview_failed')}
                                  className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/40 transition cursor-pointer disabled:opacity-50"
                                  title="Đánh dấu không đạt phỏng vấn"
                                >
                                  Từ chối
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={isUpdatingStatus === cv.id}
                                onClick={() => handleUpdate(cv.id, 'cv_passed')}
                                className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 transition cursor-pointer disabled:opacity-50"
                                title="Đặt lại trạng thái về chờ phỏng vấn"
                              >
                                Đặt lại
                              </button>
                            )}

                            {/* Download CV */}
                            <button
                              type="button"
                              disabled={isDownloading === cv.id}
                              onClick={() => handleDownload(cv)}
                              className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-xs hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
                              title="Tải tệp CV PDF"
                            >
                              Tải CV
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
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
          onUpdateCv={(updated) => {
            if (updated.status && updated.status !== selectedCv.status) {
              onUpdateStatus(selectedCv.id, updated.status as CvStatus)
            }
            setSelectedCv(updated)
          }}
        />
      )}

      {/* ── Create Availability Modal ── */}
      <CreateAvailabilityModal
        isOpen={isCreateAvailModalOpen}
        sessions={sessions}
        onClose={() => setIsCreateAvailModalOpen(false)}
        onSuccess={() => onRefresh()}
      />
    </div>
  )
}
