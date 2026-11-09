import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'

export type TimePeriod = 'week' | 'month' | 'year' | 'all'

/**
 * Validates remaining SLA days:
 * Target date is sla_due_at or application_deadline.
 * Difference in full days relative to now.
 */
function getSlaRemainingDays(
  session: RecruitmentSession,
  now: Date,
): number | null {
  const targetDateStr = session.sla_due_at || session.application_deadline
  if (!targetDateStr) return null
  const target = new Date(targetDateStr)
  if (Number.isNaN(target.getTime())) return null

  const diffMs = target.getTime() - now.getTime()
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * Checks whether an ISO date string falls into the given time period.
 */
function isInTimePeriod(
  dateStr: string | null | undefined,
  period: TimePeriod,
  now: Date,
): boolean {
  if (period === 'all') return true
  if (!dateStr) return false
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return false

  if (period === 'year') {
    return d.getFullYear() === now.getFullYear()
  }

  if (period === 'month') {
    return (
      d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    )
  }

  if (period === 'week') {
    const current = new Date(now)
    const day = current.getDay()
    const diffToMonday = current.getDate() - day + (day === 0 ? -6 : 1)
    const startOfWeek = new Date(current.setDate(diffToMonday))
    startOfWeek.setHours(0, 0, 0, 0)

    const endOfWeek = new Date(startOfWeek)
    endOfWeek.setDate(startOfWeek.getDate() + 6)
    endOfWeek.setHours(23, 59, 59, 999)

    return d >= startOfWeek && d <= endOfWeek
  }

  return true
}

function getCountdownBadge(days: number | null) {
  if (days === null) {
    return {
      text: 'Chưa đặt SLA',
      cls: 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/20',
      dotCls: 'bg-slate-400',
    }
  }
  if (days < 0) {
    return {
      text: `Quá hạn ${Math.abs(days)} ngày`,
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30',
      dotCls: 'bg-rose-500',
    }
  }
  if (days === 0) {
    return {
      text: 'Hết hạn hôm nay',
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 animate-pulse',
      dotCls: 'bg-rose-500',
    }
  }
  if (days <= 2) {
    return {
      text: `Còn ${days} ngày (Khẩn)`,
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30',
      dotCls: 'bg-rose-500',
    }
  }
  if (days <= 5) {
    return {
      text: `Còn ${days} ngày`,
      cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30',
      dotCls: 'bg-amber-500',
    }
  }
  return {
    text: `Còn ${days} ngày`,
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30',
    dotCls: 'bg-emerald-500',
  }
}

export default function HrDashboard() {
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [activeTableTab, setActiveTableTab] = useState<
    'assigned' | 'pending_cvs' | 'expiring' | 'completed'
  >('assigned')
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null)

  // Query Recruitment Sessions
  const sessionsQuery = useQuery({
    queryKey: ['hr-dashboard-sessions'],
    queryFn: ({ signal }) =>
      recruitmentSessionRepository.list({ page_size: 100 }, signal),
    staleTime: 60000,
  })

  const isLoading = sessionsQuery.isLoading
  const now = useMemo(() => new Date(), [])

  // Filter sessions assigned to this HR (or all sessions if none assigned yet)
  const hrSessions = useMemo(() => {
    const items = sessionsQuery.data?.items || []
    if (!user) return items
    const matched = items.filter(
      (s) =>
        s.assigned_hr_id === user.id ||
        (user.fullname && s.assigned_hr_name === user.fullname),
    )
    return matched.length > 0 ? matched : items
  }, [sessionsQuery.data?.items, user])

  // Filter sessions by selected time period
  const filteredSessions = useMemo(() => {
    if (period === 'all') return hrSessions
    return hrSessions.filter(
      (s) =>
        isInTimePeriod(s.created_at, period, now) ||
        isInTimePeriod(s.sla_due_at, period, now) ||
        isInTimePeriod(s.application_deadline, period, now) ||
        isInTimePeriod(s.updated_at, period, now),
    )
  }, [hrSessions, period, now])

  // 1. Vị trí đang mở phụ trách
  const activeAssignedSessions = useMemo(() => {
    return filteredSessions.filter((s) => s.status === 'OPEN')
  }, [filteredSessions])

  // 2. Vị trí có CV chờ duyệt
  const sessionsWithPendingCv = useMemo(() => {
    return activeAssignedSessions.filter((s) => (s.pending_cv_count || 0) > 0)
  }, [activeAssignedSessions])

  // 3. Vị trí sắp chạm hạn SLA (< 5 ngày)
  const expiringSoonSessions = useMemo(() => {
    return activeAssignedSessions.filter((s) => {
      const days = getSlaRemainingDays(s, now)
      return days !== null && days <= 5
    })
  }, [activeAssignedSessions, now])

  // 4. Vị trí đã tuyển đủ chỉ tiêu hoặc đã đóng
  const completedSessions = useMemo(() => {
    return filteredSessions.filter(
      (s) =>
        s.status === 'CLOSED' ||
        (s.headcount > 0 && s.hired_count >= s.headcount),
    )
  }, [filteredSessions])

  // Key metrics
  const totalHeadcount = useMemo(() => {
    return filteredSessions.reduce((acc, s) => acc + (s.headcount || 0), 0)
  }, [filteredSessions])

  const totalOpenHeadcount = useMemo(() => {
    return activeAssignedSessions.reduce(
      (acc, s) => acc + (s.headcount || 0),
      0,
    )
  }, [activeAssignedSessions])

  const totalHired = useMemo(() => {
    return filteredSessions.reduce((acc, s) => acc + (s.hired_count || 0), 0)
  }, [filteredSessions])

  const fillRate = useMemo(() => {
    if (totalHeadcount === 0) return 0
    return Math.min(100, Math.round((totalHired / totalHeadcount) * 100))
  }, [totalHired, totalHeadcount])

  const totalPendingCvs = useMemo(() => {
    return activeAssignedSessions.reduce(
      (acc, s) => acc + (s.pending_cv_count || 0),
      0,
    )
  }, [activeAssignedSessions])

  const totalCvs = useMemo(() => {
    return activeAssignedSessions.reduce(
      (acc, s) => acc + (s.total_cv_count || 0),
      0,
    )
  }, [activeAssignedSessions])

  // Donut chart status breakdown
  const sessionStatusBreakdown = useMemo(() => {
    let completedCount = 0
    let onTrackCount = 0
    let warningCount = 0
    let overdueCount = 0

    filteredSessions.forEach((s) => {
      const isCompleted =
        s.status === 'CLOSED' ||
        (s.headcount > 0 && s.hired_count >= s.headcount)
      if (isCompleted) {
        completedCount++
        return
      }

      const days = getSlaRemainingDays(s, now)
      if (days !== null && days < 0) {
        overdueCount++
      } else if (days !== null && days <= 5) {
        warningCount++
      } else {
        onTrackCount++
      }
    })

    return [
      {
        key: 'completed',
        label: 'Đã hoàn thành',
        count: completedCount,
        color: '#10B981', // emerald
      },
      {
        key: 'on_track',
        label: 'Đúng hạn SLA',
        count: onTrackCount,
        color: '#0EA5E9', // sky
      },
      {
        key: 'warning',
        label: 'SLA < 5 ngày',
        count: warningCount,
        color: '#F59E0B', // amber
      },
      {
        key: 'overdue',
        label: 'Quá hạn SLA',
        count: overdueCount,
        color: '#F43F5E', // rose
      },
    ]
  }, [filteredSessions, now])

  const totalSessionsCount = filteredSessions.length

  // Slices for Donut Chart
  const donutSlices = useMemo(() => {
    const radius = 54
    const circumference = 2 * Math.PI * radius
    const nonZeroCount = sessionStatusBreakdown.filter((s) => s.count > 0).length
    const gap = nonZeroCount > 1 ? 4 : 0

    let accumulatedOffset = 0
    return sessionStatusBreakdown.map((slice) => {
      const percentage =
        totalSessionsCount > 0
          ? Math.round((slice.count / totalSessionsCount) * 100)
          : 0
      const arcLength =
        totalSessionsCount > 0
          ? (slice.count / totalSessionsCount) * circumference
          : 0
      const visibleLength = Math.max(0, arcLength - gap)
      const dashArray = `${visibleLength} ${Math.max(0, circumference - visibleLength)}`
      const dashOffset = -accumulatedOffset
      accumulatedOffset += arcLength

      return {
        ...slice,
        percentage,
        dashArray,
        dashOffset,
      }
    })
  }, [sessionStatusBreakdown, totalSessionsCount])

  const hoveredSlice = useMemo(() => {
    if (!hoveredSliceKey) return null
    return donutSlices.find((s) => s.key === hoveredSliceKey) || null
  }, [hoveredSliceKey, donutSlices])

  const displayName =
    user?.fullname || user?.firstName || user?.username || 'Chuyên viên HR'

  return (
    <main className="ws-page font-sans space-y-6">
      {/* Page Heading & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tổng quan tuyển dụng (Chuyên viên HR)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Chào {displayName}, theo dõi các phiên tuyển dụng được giao, lọc hồ sơ ứng viên và tiến độ SLA.
          </p>
        </div>

        {/* Time Period Filter Pills + Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] p-1 shadow-xs"
            role="radiogroup"
            aria-label="Lọc thời gian"
          >
            {(
              [
                { id: 'week', label: 'Tuần này' },
                { id: 'month', label: 'Tháng này' },
                { id: 'year', label: 'Năm nay' },
                { id: 'all', label: 'Tất cả' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  period === opt.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Link
            to="/recruitment-sessions"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold shadow-xs transition"
          >
            <span>Quản lý phiên tuyển dụng</span>
            <span>↗</span>
          </Link>
        </div>
      </div>

      {/* 4 Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Vị trí phụ trách */}
        <div
          onClick={() => setActiveTableTab('assigned')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'assigned'
              ? 'border-sky-500 ring-2 ring-sky-500/20 bg-sky-50/50 dark:bg-[#152332]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-sky-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-sky-500/15 p-2 text-sky-600 dark:text-sky-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-sky-500/10 dark:bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-400 uppercase tracking-wider">
              Đang phụ trách
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : activeAssignedSessions.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Phiên tuyển dụng phụ trách
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {totalOpenHeadcount} chỉ tiêu nhân sự cần tuyển
            </p>
          </div>
        </div>

        {/* Metric 2: Hồ sơ chờ xét duyệt */}
        <div
          onClick={() => setActiveTableTab('pending_cvs')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'pending_cvs'
              ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/50 dark:bg-[#201D1A]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-amber-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-amber-500/15 p-2 text-amber-600 dark:text-amber-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              {totalPendingCvs} CV chờ
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : totalPendingCvs}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Hồ sơ chờ kiểm tra / duyệt
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tổng {totalCvs} ứng viên đã tiếp nhận
            </p>
          </div>
        </div>

        {/* Metric 3: Đã tuyển thành công */}
        <div
          onClick={() => setActiveTableTab('completed')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'completed'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/50 dark:bg-[#132523]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-emerald-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-emerald-500/15 p-2 text-emerald-600 dark:text-emerald-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              {fillRate}% chỉ tiêu
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : `${totalHired} / ${totalHeadcount}`}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Đã tuyển thành công
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Hoàn thành {fillRate}% chỉ tiêu đợt tuyển
            </p>
          </div>
        </div>

        {/* Metric 4: Phiên sắp hết hạn SLA */}
        <div
          onClick={() => setActiveTableTab('expiring')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'expiring'
              ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/50 dark:bg-[#251A24]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-rose-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-rose-500/15 p-2 text-rose-600 dark:text-rose-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-rose-500/10 dark:bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
              SLA &lt; 5 ngày
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : expiringSoonSessions.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Phiên sắp chạm hạn SLA
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Cần đẩy nhanh tiến độ duyệt & phỏng vấn
            </p>
          </div>
        </div>
      </div>

      {/* Middle Section: Donut Chart & Position Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Card (5 cols): Session SLA & Status Donut Chart */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#1E2638]">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Tình trạng SLA các phiên phụ trách
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Phân bố tiến độ hoàn thành so với hạn cam kết SLA
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Tổng {totalSessionsCount} phiên
              </span>
            </div>

            {/* Donut Chart */}
            <div className="mt-6 flex flex-col items-center">
              <div className="relative flex items-center justify-center py-2">
                <svg
                  width="180"
                  height="180"
                  viewBox="0 0 180 180"
                  className="overflow-visible"
                >
                  {/* Background Ring */}
                  <circle
                    cx="90"
                    cy="90"
                    r="54"
                    fill="transparent"
                    stroke="currentColor"
                    className="text-slate-100 dark:text-[#1E2638]"
                    strokeWidth="22"
                  />

                  {/* Slices */}
                  {donutSlices.map((slice) => {
                    if (slice.count === 0) return null
                    const isHovered = hoveredSliceKey === slice.key
                    return (
                      <circle
                        key={slice.key}
                        cx="90"
                        cy="90"
                        r="54"
                        fill="transparent"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 26 : 22}
                        strokeDasharray={slice.dashArray}
                        strokeDashoffset={slice.dashOffset}
                        transform="rotate(-90 90 90)"
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredSliceKey(slice.key)}
                        onMouseLeave={() => setHoveredSliceKey(null)}
                      />
                    )
                  })}

                  {/* Center Text */}
                  <g className="pointer-events-none select-none text-center">
                    {hoveredSlice ? (
                      <>
                        <text
                          x="90"
                          y="84"
                          textAnchor="middle"
                          className="text-2xl font-bold fill-slate-900 dark:fill-white font-sans"
                        >
                          {hoveredSlice.percentage}%
                        </text>
                        <text
                          x="90"
                          y="102"
                          textAnchor="middle"
                          className="text-xs font-semibold fill-slate-600 dark:fill-slate-300 font-sans"
                        >
                          {hoveredSlice.count} phiên
                        </text>
                      </>
                    ) : (
                      <>
                        <text
                          x="90"
                          y="84"
                          textAnchor="middle"
                          className="text-3xl font-bold fill-slate-900 dark:fill-white font-sans"
                        >
                          {totalSessionsCount}
                        </text>
                        <text
                          x="90"
                          y="102"
                          textAnchor="middle"
                          className="text-[10px] font-semibold tracking-wider fill-slate-400 dark:fill-slate-500 uppercase font-sans"
                        >
                          Phiên tuyển dụng
                        </text>
                      </>
                    )}
                  </g>
                </svg>
              </div>

              {/* Legend */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 pt-4 border-t border-slate-100 dark:border-[#1E2638] w-full text-xs">
                {donutSlices.map((slice) => {
                  const isHovered = hoveredSliceKey === slice.key
                  return (
                    <div
                      key={slice.key}
                      onMouseEnter={() => setHoveredSliceKey(slice.key)}
                      onMouseLeave={() => setHoveredSliceKey(null)}
                      className={`flex items-center justify-between p-1.5 rounded-lg transition-colors cursor-pointer ${
                        isHovered
                          ? 'bg-slate-100 dark:bg-[#1E2638]'
                          : 'hover:bg-slate-50 dark:hover:bg-[#182030]'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        <span className="text-slate-600 dark:text-slate-400 truncate">
                          {slice.label}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 shrink-0 ml-2">
                        {slice.count} ({slice.percentage}%)
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Card (7 cols): Vị trí cần ưu tiên xử lý hồ sơ */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#1E2638]">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Vị trí cần ưu tiên tuyển dụng
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Các vị trí đang mở có hồ sơ chờ kiểm tra hoặc SLA sắp hết
                </p>
              </div>
              <Link
                to="/recruitment-sessions"
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                Mở kho phiên ↗
              </Link>
            </div>

            {/* List of priority positions */}
            <div className="mt-4 space-y-3.5">
              {activeAssignedSessions.length === 0 ? (
                <div className="py-12 text-center text-slate-400 dark:text-slate-500 text-xs">
                  Hiện bạn chưa có phiên tuyển dụng nào đang mở trong thời gian này.
                </div>
              ) : (
                activeAssignedSessions.slice(0, 4).map((s) => {
                  const hired = s.hired_count || 0
                  const headcount = s.headcount || 1
                  const pct = Math.min(
                    100,
                    Math.round((hired / Math.max(1, headcount)) * 100),
                  )
                  const slaDays = getSlaRemainingDays(s, now)
                  const badge = getCountdownBadge(slaDays)

                  return (
                    <div
                      key={s.id}
                      className="p-3.5 rounded-xl border border-slate-100 dark:border-[#1E2638] bg-slate-50/50 dark:bg-[#161D2B] hover:border-slate-200 dark:hover:border-[#263248] transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs truncate">
                              {s.jd_role || 'Vị trí tuyển dụng'}
                            </span>
                            {s.jd_level && (
                              <span className="rounded bg-slate-200 dark:bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-300">
                                {s.jd_level}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              HM:{' '}
                              <strong className="text-slate-700 dark:text-slate-300 font-medium">
                                {s.hiring_manager_name || 'Hiring Manager'}
                              </strong>
                            </span>
                            <span>•</span>
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {s.pending_cv_count || 0} hồ sơ chờ duyệt
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badge.cls}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${badge.dotCls}`} />
                            {badge.text}
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-slate-500 dark:text-slate-400">
                            Tiến độ: {hired}/{headcount} người
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 dark:bg-[#1E293B] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all bg-emerald-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1E2638] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Đang phụ trách: <strong>{activeAssignedSessions.length} vị trí</strong>
            </span>
            <Link
              to="/recruitment-sessions"
              className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold"
            >
              Mở không gian tuyển dụng ↗
            </Link>
          </div>
        </div>
      </div>

      {/* Detail Table Section */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs overflow-hidden">
        {/* Table Tabs */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 dark:border-[#1E2638] flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTableTab('assigned')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'assigned'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Vị trí đang phụ trách ({activeAssignedSessions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('pending_cvs')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'pending_cvs'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Cần duyệt CV ({sessionsWithPendingCv.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('expiring')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'expiring'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Sắp hết hạn SLA ({expiringSoonSessions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('completed')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'completed'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Đã hoàn thành ({completedSessions.length})
            </button>
          </div>
        </div>

        {/* Tab Content Tables */}
        <div className="overflow-x-auto">
          {activeTableTab === 'assigned' && (
            <HrSessionsTable
              sessions={activeAssignedSessions}
              now={now}
              emptyMessage="Không có phiên tuyển dụng nào đang phụ trách trong thời gian này."
            />
          )}

          {activeTableTab === 'pending_cvs' && (
            <HrSessionsTable
              sessions={sessionsWithPendingCv}
              now={now}
              emptyMessage="Tất cả các hồ sơ đã được xử lý xong, không có CV chờ kiểm tra."
            />
          )}

          {activeTableTab === 'expiring' && (
            <HrSessionsTable
              sessions={expiringSoonSessions}
              now={now}
              emptyMessage="Không có phiên tuyển dụng nào sắp hết hạn SLA dưới 5 ngày."
            />
          )}

          {activeTableTab === 'completed' && (
            <HrSessionsTable
              sessions={completedSessions}
              now={now}
              emptyMessage="Chưa có phiên tuyển dụng nào hoàn tất chỉ tiêu trong thời gian này."
            />
          )}
        </div>
      </div>
    </main>
  )
}

function HrSessionsTable({
  sessions,
  now,
  emptyMessage,
}: {
  sessions: RecruitmentSession[]
  now: Date
  emptyMessage: string
}) {
  if (sessions.length === 0) {
    return (
      <div className="py-12 px-6 text-center text-slate-400 dark:text-slate-500 text-xs">
        <svg
          className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600 mb-2"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        <p>{emptyMessage}</p>
      </div>
    )
  }

  return (
    <table className="w-full text-left text-xs border-collapse">
      <thead>
        <tr className="border-b border-slate-200/80 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#101725] text-xs font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
          <th className="px-5 py-3.5">Vị trí & Cấp bậc</th>
          <th className="px-4 py-3.5">Kỹ năng</th>
          <th className="px-4 py-3.5">Hiring Manager</th>
          <th className="px-4 py-3.5">Tiến độ tuyển dụng</th>
          <th className="px-4 py-3.5">Hồ sơ ứng viên</th>
          <th className="px-4 py-3.5">Thời hạn SLA</th>
          <th className="px-5 py-3.5 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-[#1C2638]">
        {sessions.map((s) => {
          const hired = s.hired_count || 0
          const headcount = s.headcount || 1
          const progressPercent = Math.min(
            100,
            Math.round((hired / Math.max(1, headcount)) * 100),
          )
          const slaRemainingDays = getSlaRemainingDays(s, now)
          const badge = getCountdownBadge(slaRemainingDays)

          return (
            <tr
              key={s.id}
              className="hover:bg-slate-50/50 dark:hover:bg-[#182235]/60 transition duration-100"
            >
              {/* Position & Level */}
              <td className="px-5 py-3.5">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 block text-[13px]">
                    {s.jd_role || 'Vị trí tuyển dụng'}
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    {s.jd_level && (
                      <span className="rounded bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        {s.jd_level}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                      #{s.intake_code || s.id.slice(0, 8)}
                    </span>
                  </div>
                </div>
              </td>

              {/* Skills */}
              <td className="px-4 py-3.5">
                <div className="flex flex-wrap gap-1 max-w-[180px]">
                  {(s.jd_skills || []).slice(0, 3).map((sk) => (
                    <span
                      key={sk}
                      className="rounded bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-300"
                    >
                      {sk}
                    </span>
                  ))}
                  {(s.jd_skills || []).length > 3 && (
                    <span className="rounded bg-slate-100 dark:bg-[#1E293B] px-1 py-0.5 text-[10px] text-slate-500">
                      +{(s.jd_skills || []).length - 3}
                    </span>
                  )}
                  {(!s.jd_skills || s.jd_skills.length === 0) && (
                    <span className="text-slate-400 text-[11px]">—</span>
                  )}
                </div>
              </td>

              {/* Hiring Manager */}
              <td className="px-4 py-3.5">
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {s.hiring_manager_name || (
                    <i className="text-slate-400">Chưa chỉ định</i>
                  )}
                </span>
              </td>

              {/* Progress */}
              <td className="px-4 py-3.5 min-w-[130px]">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {hired}/{headcount} người
                  </span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-[#1E293B] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all bg-emerald-600"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </td>

              {/* Candidates */}
              <td className="px-4 py-3.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {s.total_cv_count || 0}
                  </span>
                  <span className="text-slate-400">hồ sơ</span>
                  {s.pending_cv_count > 0 && (
                    <span className="rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                      {s.pending_cv_count} chờ duyệt
                    </span>
                  )}
                </div>
              </td>

              {/* SLA */}
              <td className="px-4 py-3.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badge.cls}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dotCls}`} />
                  {badge.text}
                </span>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                  {formatDate(s.sla_due_at || s.application_deadline)}
                </div>
              </td>

              {/* Actions */}
              <td className="px-5 py-3.5 text-right">
                <Link
                  to="/recruitment-sessions"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold shadow-xs transition"
                >
                  Chi tiết ↗
                </Link>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

