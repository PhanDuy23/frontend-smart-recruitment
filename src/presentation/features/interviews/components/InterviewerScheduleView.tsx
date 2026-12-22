// Giao diện danh sách lịch phỏng vấn được phân công cho Interviewer.
import { useCallback, useEffect, useMemo, useState, type FC } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getCvLevelLabel, type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type AvailabilitySchedule } from '@/domain/models/Availability'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { resolveCvPositionLabel } from '@/presentation/features/cv/cvHelpers'
import { DataTablePagination } from '@/presentation/components/table'
import {
  AdvancedFilterButton,
  AdvancedFilterDrawer,
  FilterCheckboxGrid,
  FilterChipsBar,
  FilterDrawerSection,
  FilterOptionGrid,
  SessionFilterSelect,
  toggleMultiValue,
  type FilterChipItem,
} from '@/presentation/components/modal/AdvancedFilterDrawer'
import { InterviewEvaluationModal } from './InterviewEvaluationModal'
import { InterviewModeBadge } from './InterviewModeBadge'
import {
  DAY_LABELS,
  formatLocalDate,
  formatScheduleFull,
  getWeekDays,
} from '../utils/calendarUtils'

export interface InterviewerScheduleViewProps {
  cvs: CVDetail[]
  sessions: RecruitmentSession[]
  mySchedules?: AvailabilitySchedule[]
  loading?: boolean
  onRefresh: () => void
  onUpdateStatus?: (cvId: string, status: CvStatus) => Promise<void>
  onUpdateNote?: (cvId: string, note: string | null) => void
  onDownloadCv?: (cv: CVDetail) => Promise<void>
}

type InterviewerStatusFilter =
  | 'WAITING_SCHEDULE'
  | 'SCHEDULED'
  | 'INTERVIEWED'
  | 'INTERVIEW_PASSED'
  | 'INTERVIEW_FAILED'
type InterviewerModeFilter = 'ONLINE' | 'OFFLINE' | 'UNSPECIFIED'
type ViewMode = 'LIST' | 'CALENDAR'

const STATUS_FILTER_LABELS: Record<InterviewerStatusFilter, string> = {
  WAITING_SCHEDULE: 'Chưa đặt lịch',
  SCHEDULED: 'Đã đặt lịch',
  INTERVIEWED: 'Đã phỏng vấn',
  INTERVIEW_PASSED: 'Đạt phỏng vấn',
  INTERVIEW_FAILED: 'Không đạt',
}

const MODE_FILTER_LABELS: Record<InterviewerModeFilter, string> = {
  ONLINE: 'Trực tuyến',
  OFFLINE: 'Trực tiếp',
  UNSPECIFIED: 'Chưa xác định',
}

function getInterviewerCvStatus(cv: CVDetail): InterviewerStatusFilter {
  const s = (cv.status || '').toLowerCase()
  if (s === 'interview_passed') return 'INTERVIEW_PASSED'
  if (s === 'interview_failed') return 'INTERVIEW_FAILED'
  if (cv.interview_schedule) {
    return cv.note?.trim() ? 'INTERVIEWED' : 'SCHEDULED'
  }
  return 'WAITING_SCHEDULE'
}

function getInterviewerCvMode(cv: CVDetail): InterviewerModeFilter {
  const normalized = String(cv.interview_mode || '').trim().toUpperCase()
  const loc = (cv.interview_location || '').trim()
  if (!normalized && !loc) return 'UNSPECIFIED'
  if (
    normalized === 'OFFLINE' ||
    normalized.includes('TRỰC TIẾP') ||
    normalized.includes('VĂN PHÒNG')
  ) {
    return 'OFFLINE'
  }
  return 'ONLINE'
}

export const InterviewerScheduleView: FC<InterviewerScheduleViewProps> = ({
  cvs,
  sessions,
  mySchedules = [],
  loading = false,
  onRefresh,
  onUpdateStatus: _onUpdateStatus,
  onUpdateNote,
  onDownloadCv: _onDownloadCv,
}) => {
  // UI states
  const [viewMode, setViewMode] = useState<ViewMode>('LIST')
  const [statusFilters, setStatusFilters] = useState<InterviewerStatusFilter[]>([])
  const [modeFilters, setModeFilters] = useState<InterviewerModeFilter[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [draftSessionId, setDraftSessionId] = useState<string>('ALL')
  const [draftStatusFilters, setDraftStatusFilters] = useState<
    InterviewerStatusFilter[]
  >([])
  const [draftModeFilters, setDraftModeFilters] = useState<
    InterviewerModeFilter[]
  >([])
  const [draftOnlyMyAssigned, setDraftOnlyMyAssigned] = useState(true)
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [evaluatingCv, setEvaluatingCv] = useState<CVDetail | null>(null)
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

  // Displayed CVs in list view (includes both scheduled and unscheduled so evaluation button reflects schedule state)
  const displayedCvs = useMemo(() => {
    if (onlyMyAssigned && myAssignedCount > 0) {
      return cvs.filter((c) => isAssignedToMe(c) || !c.interview_schedule)
    }
    return cvs
  }, [cvs, onlyMyAssigned, myAssignedCount, isAssignedToMe])

  // Filtered CVs
  const filteredCvs = useMemo(() => {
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

      // Status filter
      if (
        statusFilters.length > 0 &&
        !statusFilters.includes(getInterviewerCvStatus(cv))
      ) {
        return false
      }

      // Interview mode filter
      if (
        modeFilters.length > 0 &&
        !modeFilters.includes(getInterviewerCvMode(cv))
      ) {
        return false
      }

      return true
    })
  }, [displayedCvs, selectedSessionId, searchTerm, statusFilters, modeFilters])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilters, modeFilters, selectedSessionId, onlyMyAssigned])

  // Paginated CVs for list view
  const paginatedCvs = useMemo(() => {
    return filteredCvs.slice((page - 1) * pageSize, page * pageSize)
  }, [filteredCvs, page, pageSize])

  const openDrawer = () => {
    setDraftSessionId(selectedSessionId)
    setDraftStatusFilters(statusFilters)
    setDraftModeFilters(modeFilters)
    setDraftOnlyMyAssigned(onlyMyAssigned)
    setIsDrawerOpen(true)
  }

  const applyDrawer = () => {
    setSelectedSessionId(draftSessionId)
    setStatusFilters(draftStatusFilters)
    setModeFilters(draftModeFilters)
    setOnlyMyAssigned(draftOnlyMyAssigned)
    setIsDrawerOpen(false)
  }

  const filterChips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = []
    if (selectedSessionId !== 'ALL') {
      const found = sessionMap.get(selectedSessionId)
      const label = found
        ? `#${found.intake_code || found.jd_role}`
        : selectedSessionId.slice(0, 8)
      items.push({
        key: 'session',
        label: `Phiên: ${label}`,
        onRemove: () => setSelectedSessionId('ALL'),
      })
    }
    for (const status of statusFilters) {
      items.push({
        key: `status-${status}`,
        label: `Trạng thái: ${STATUS_FILTER_LABELS[status]}`,
        onRemove: () =>
          setStatusFilters((prev) => prev.filter((item) => item !== status)),
      })
    }
    for (const mode of modeFilters) {
      items.push({
        key: `mode-${mode}`,
        label: `Hình thức: ${MODE_FILTER_LABELS[mode]}`,
        onRemove: () =>
          setModeFilters((prev) => prev.filter((item) => item !== mode)),
      })
    }
    if (myAssignedCount > 0 && onlyMyAssigned) {
      items.push({
        key: 'scope',
        label: 'Phạm vi: Lịch của tôi',
        onRemove: () => setOnlyMyAssigned(false),
      })
    }
    return items
  }, [
    selectedSessionId,
    sessionMap,
    statusFilters,
    modeFilters,
    myAssignedCount,
    onlyMyAssigned,
  ])

  // Calendar week days
  const weekDays = useMemo(() => getWeekDays(weekRef), [weekRef])

  return (
    <div className="space-y-6">
      {/* ── Lịch phỏng vấn được giao ── */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-[#222E42] dark:bg-[#131926] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-stone-900 dark:text-white">
              Danh sách lịch phỏng vấn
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

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-100 dark:border-slate-800">
          {/* Search Box */}
          <div className="relative min-w-[220px] flex-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên ứng viên, email, SĐT..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-8 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <AdvancedFilterButton
            id="interviewer-advanced-filter-toggle"
            activeCount={filterChips.length}
            isOpen={isDrawerOpen}
            onClick={openDrawer}
          />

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

        <FilterChipsBar
          chips={filterChips}
          className="!pt-1"
          onClearAll={() => {
            setSelectedSessionId('ALL')
            setStatusFilters([])
            setModeFilters([])
            setOnlyMyAssigned(false)
          }}
        />
      </div>

      <AdvancedFilterDrawer
        isOpen={isDrawerOpen}
        subtitle="Lọc ca phỏng vấn theo phiên, trạng thái, hình thức và phạm vi lịch"
        onClose={() => setIsDrawerOpen(false)}
        onApply={applyDrawer}
      >
        <FilterDrawerSection
          title="Phiên tuyển dụng"
          hasSelection={draftSessionId !== 'ALL'}
          onClear={() => setDraftSessionId('ALL')}
        >
          <SessionFilterSelect
            ariaLabel="Chọn phiên tuyển dụng"
            sessions={sessions}
            value={draftSessionId}
            onChange={setDraftSessionId}
            includeEmptyOption={false}
            showStatus={false}
          />
        </FilterDrawerSection>

        <FilterDrawerSection
          title="Trạng thái"
          hasSelection={draftStatusFilters.length > 0}
          onClear={() => setDraftStatusFilters([])}
        >
          <FilterCheckboxGrid
            options={[
              {
                value: 'WAITING_SCHEDULE',
                label: STATUS_FILTER_LABELS.WAITING_SCHEDULE,
              },
              { value: 'SCHEDULED', label: STATUS_FILTER_LABELS.SCHEDULED },
              {
                value: 'INTERVIEWED',
                label: STATUS_FILTER_LABELS.INTERVIEWED,
              },
              {
                value: 'INTERVIEW_PASSED',
                label: STATUS_FILTER_LABELS.INTERVIEW_PASSED,
              },
              {
                value: 'INTERVIEW_FAILED',
                label: STATUS_FILTER_LABELS.INTERVIEW_FAILED,
              },
            ]}
            selected={draftStatusFilters}
            onToggle={(val) =>
              setDraftStatusFilters((prev) => toggleMultiValue(prev, val))
            }
          />
        </FilterDrawerSection>

        <FilterDrawerSection
          title="Hình thức"
          hasSelection={draftModeFilters.length > 0}
          onClear={() => setDraftModeFilters([])}
        >
          <FilterCheckboxGrid
            options={[
              { value: 'ONLINE', label: MODE_FILTER_LABELS.ONLINE },
              { value: 'OFFLINE', label: MODE_FILTER_LABELS.OFFLINE },
              { value: 'UNSPECIFIED', label: MODE_FILTER_LABELS.UNSPECIFIED },
            ]}
            selected={draftModeFilters}
            onToggle={(val) =>
              setDraftModeFilters((prev) => toggleMultiValue(prev, val))
            }
          />
        </FilterDrawerSection>

        {myAssignedCount > 0 && (
          <FilterDrawerSection
            title="Phạm vi lịch"
            hasSelection={draftOnlyMyAssigned}
            onClear={() => setDraftOnlyMyAssigned(false)}
          >
            <FilterOptionGrid
              name="interviewer-scope"
              options={[
                { value: 'MINE', label: 'Lịch của tôi' },
                { value: 'ALL', label: 'Tất cả' },
              ]}
              value={draftOnlyMyAssigned ? 'MINE' : 'ALL'}
              onChange={(v) => setDraftOnlyMyAssigned(v === 'MINE')}
            />
          </FilterDrawerSection>
        )}
      </AdvancedFilterDrawer>

      {/* ── VIEW MODE 1: LIST VIEW (Clean Table, matches HR screen) ── */}
      {viewMode === 'LIST' && (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/75 text-[11px] font-bold uppercase tracking-wider text-stone-900 dark:border-slate-800 dark:bg-slate-900/60 dark:text-white">
                  <th className="py-3.5 px-4 w-[210px]">Ứng viên</th>
                  <th className="py-3.5 px-4">Vị trí & Phiên tuyển dụng</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Trạng thái</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Lịch phỏng vấn</th>
                  <th className="py-3.5 px-4 min-w-[260px]">Đánh giá</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {filteredCvs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-stone-400 dark:text-slate-500 italic">
                      Không có buổi phỏng vấn phù hợp.
                    </td>
                  </tr>
                ) : (
                  paginatedCvs.map((cv) => {
                    const candidate = cv.candidate
                    const session = cv.recruitment_session_id
                      ? sessionMap.get(cv.recruitment_session_id)
                      : null
                    const levelLabel = getCvLevelLabel(cv) || session?.jd_level || null
                    const positionLabel =
                      resolveCvPositionLabel(
                        cv.title,
                        candidate?.full_name,
                        session?.jd_role,
                      ) || 'Vị trí phỏng vấn'
                    const statusLower = (cv.status || '').toLowerCase()
                    const isPassed = statusLower === 'interview_passed'
                    const isFailed = statusLower === 'interview_failed'
                    const noteText = cv.note || ''

                    return (
                      <tr
                        key={cv.id}
                        onClick={() => setSelectedCv(cv)}
                        className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40 transition group cursor-pointer"
                      >
                        {/* 1. Candidate Info */}
                        <td className="py-3.5 px-4 w-[210px] max-w-[220px]">
                          <div className="min-w-0 space-y-0.5">
                            <p
                              className="truncate font-bold text-stone-900 group-hover:text-emerald-600 dark:text-white dark:group-hover:text-emerald-400 transition-colors"
                              title={candidate?.full_name || undefined}
                            >
                              {candidate?.full_name || 'Ứng viên chưa đặt tên'}
                            </p>
                            {candidate?.email && (
                              <p
                                className="truncate text-[11px] text-stone-500 group-hover:text-stone-700 dark:text-slate-400 dark:group-hover:text-slate-300 transition-colors"
                                title={candidate.email}
                              >
                                {candidate.email}
                              </p>
                            )}
                            {candidate?.phone_number && (
                              <p className="truncate text-[11px] text-stone-500 group-hover:text-stone-700 dark:text-slate-400 dark:group-hover:text-slate-300 transition-colors">
                                {candidate.phone_number}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* 2. Position & Session */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <p className="font-semibold text-stone-800 group-hover/pos:text-emerald-600 dark:text-slate-200 dark:group-hover:text-emerald-400 transition-colors">
                              {positionLabel}
                            </p>
                            {(session || levelLabel) && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {session && (
                                  <span
                                    className="inline-flex items-center rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                    title={session.jd_role || undefined}
                                  >
                                    #{session.intake_code || session.jd_role}
                                  </span>
                                )}
                                {levelLabel && (
                                  <span className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                                    {levelLabel}
                                  </span>
                                )}
                              </div>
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
                          ) : cv.interview_schedule && noteText ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                              Đã phỏng vấn
                            </span>
                          ) : cv.interview_schedule ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                              Đã đặt lịch
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                              Chưa đặt lịch
                            </span>
                          )}
                        </td>

                        {/* 4. Lịch phỏng vấn (Thời gian + Hình thức) */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="space-y-1">
                            {cv.interview_schedule ? (
                              <span className="block text-xs font-semibold text-stone-900 dark:text-white">
                                {formatScheduleFull(cv.interview_schedule)}
                              </span>
                            ) : (
                              <span className="block text-[11px] italic text-stone-400 dark:text-slate-500">
                                Chưa có lịch hẹn
                              </span>
                            )}
                            {(cv.interview_schedule ||
                              cv.interview_mode ||
                              cv.interview_location) && (
                              <InterviewModeBadge
                                mode={cv.interview_mode}
                                location={cv.interview_location}
                              />
                            )}
                          </div>
                        </td>

                        {/* 5. Đánh giá */}
                        <td className="py-3.5 px-4 min-w-[260px]">
                          {noteText ? (
                            <p
                              className="line-clamp-2 text-[11px] leading-relaxed text-stone-600 dark:text-slate-300"
                              title={noteText}
                            >
                              {noteText}
                            </p>
                          ) : (
                            <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                              Chưa có đánh giá
                            </span>
                          )}
                        </td>

                        {/* 6. Action button (Đánh giá - chỉ enable khi đã đặt lịch) */}
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={!cv.interview_schedule}
                            onClick={() => setEvaluatingCv(cv)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 shadow-xs transition hover:bg-emerald-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                            title={
                              cv.interview_schedule
                                ? noteText
                                  ? 'Cập nhật đánh giá phỏng vấn'
                                  : 'Điền đánh giá phỏng vấn'
                                : 'Chỉ được đánh giá khi thí sinh đã được đặt lịch phỏng vấn'
                            }
                          >
                            {noteText ? 'Sửa đánh giá' : 'Đánh giá'}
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
                        <span className="text-[9px] text-emerald-600">Khả dụng</span>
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
          session={
            selectedCv.recruitment_session_id
              ? sessionMap.get(selectedCv.recruitment_session_id) || null
              : null
          }
          statusStage="interview"
          readOnly={true}
          canEditEvaluation={Boolean(selectedCv.interview_schedule)}
          canChangeStatus={false}
          onClose={() => setSelectedCv(null)}
          headerActions={
            <button
              type="button"
              disabled={!selectedCv.interview_schedule}
              onClick={() => setEvaluatingCv(selectedCv)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                selectedCv.interview_schedule
                  ? 'Điền đánh giá phỏng vấn'
                  : 'Chỉ được đánh giá khi thí sinh đã được đặt lịch phỏng vấn'
              }
            >
              {selectedCv.note?.trim() ? 'Sửa đánh giá' : 'Đánh giá'}
            </button>
          }
          onUpdateCv={(updated) => {
            if (updated.note !== selectedCv.note) {
              onUpdateNote?.(selectedCv.id, updated.note ?? null)
            }
            setSelectedCv(updated)
          }}
        />
      )}

      {/* ── Interview Evaluation Modal ── */}
      <InterviewEvaluationModal
        isOpen={Boolean(evaluatingCv)}
        cv={evaluatingCv}
        onClose={() => setEvaluatingCv(null)}
        onSaved={(cvId, evaluation) => {
          onUpdateNote?.(cvId, evaluation)
          setSelectedCv((prev) =>
            prev && prev.id === cvId ? { ...prev, note: evaluation } : prev,
          )
        }}
      />
    </div>
  )
}
