import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import type { HmJd } from '@/domain/models/HmJd'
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

  // Calculate full-day difference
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
    // Monday as start of week (in Vietnam/ISO)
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
    }
  }
  if (days < 0) {
    return {
      text: `Quá hạn ${Math.abs(days)} ngày`,
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30',
    }
  }
  if (days === 0) {
    return {
      text: 'Hết hạn hôm nay',
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 animate-pulse',
    }
  }
  if (days <= 2) {
    return {
      text: `Còn ${days} ngày (Khẩn)`,
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30',
    }
  }
  if (days <= 5) {
    return {
      text: `Còn ${days} ngày`,
      cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30',
    }
  }
  return {
    text: `Còn ${days} ngày`,
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30',
  }
}

export default function HrManagerDashboard() {
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [activeTableTab, setActiveTableTab] = useState<
    'expiring' | 'pending_jds' | 'missed' | 'completed'
  >('expiring')

  // Query Recruitment Sessions (fetch up to 100 recent sessions)
  const sessionsQuery = useQuery({
    queryKey: ['hrm-dashboard-sessions'],
    queryFn: ({ signal }) =>
      recruitmentSessionRepository.list({ page_size: 100 }, signal),
    staleTime: 60000,
  })

  // Query JDs / Job requests (fetch up to 100 recent JDs)
  const jdsQuery = useQuery({
    queryKey: ['hrm-dashboard-jds'],
    queryFn: ({ signal }) =>
      hrManagerJdApi.list({ page: 1, page_size: 100, search: '' }, signal),
    staleTime: 60000,
  })

  const isLoading = sessionsQuery.isLoading || jdsQuery.isLoading
  const now = useMemo(() => new Date(), [])

  // Filter raw lists client-side based on period without needing backend API
  const filteredSessions = useMemo(() => {
    const list = sessionsQuery.data?.items || []
    if (period === 'all') return list
    return list.filter(
      (s) =>
        isInTimePeriod(s.created_at, period, now) ||
        isInTimePeriod(s.sla_due_at, period, now) ||
        isInTimePeriod(s.application_deadline, period, now) ||
        isInTimePeriod(s.updated_at, period, now),
    )
  }, [sessionsQuery.data?.items, period, now])

  const filteredJds = useMemo(() => {
    const list = jdsQuery.data?.items || []
    if (period === 'all') return list
    return list.filter(
      (j) =>
        isInTimePeriod(j.created_at, period, now) ||
        isInTimePeriod(j.updated_at, period, now),
    )
  }, [jdsQuery.data?.items, period, now])

  // 1. Số lượng yêu cầu tuyển dụng cần duyệt (PENDING_COMPLETION)
  const pendingJds = useMemo(() => {
    return filteredJds.filter(
      (j) =>
        j.status === 'PENDING_COMPLETION' ||
        (j.status as string) === 'PENDING_APPROVAL' ||
        (j.status as string) === 'SUBMITTED',
    )
  }, [filteredJds])

  // 2. Các phiên sắp hết hạn (tự validate SLA còn dưới 5 ngày: 0 <= remainingDays <= 5)
  const expiringSoonSessions = useMemo(() => {
    return filteredSessions.filter((s) => {
      if (s.status !== 'OPEN') return false
      const remainingDays = getSlaRemainingDays(s, now)
      return remainingDays !== null && remainingDays >= 0 && remainingDays <= 5
    })
  }, [filteredSessions, now])

  // 3. Số lượng phiên hoàn thành (đã đóng hoặc đạt đủ chỉ tiêu)
  const completedSessions = useMemo(() => {
    return filteredSessions.filter((s) => {
      const isClosed = s.status === 'CLOSED'
      const isQuotaMet = s.hired_count >= s.headcount && s.headcount > 0
      return isClosed || isQuotaMet
    })
  }, [filteredSessions])

  // 4. Số lượng phiên đã miss (trễ SLA và chỉ tiêu không đủ)
  const missedSessions = useMemo(() => {
    return filteredSessions.filter((s) => {
      const remainingDays = getSlaRemainingDays(s, now)
      const isOverdue = remainingDays !== null && remainingDays < 0
      const isQuotaNotMet = s.hired_count < s.headcount
      return isOverdue && isQuotaNotMet
    })
  }, [filteredSessions, now])

  const displayName =
    user?.fullname || user?.firstName || user?.username || 'HR Manager'

  return (
    <main className="ws-page font-sans space-y-6">
      {/* Page Heading & Time Period Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold tracking-wider uppercase text-emerald-600 dark:text-emerald-400">
            SMART RECRUITMENT / DASHBOARD
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Tổng quan tuyển dụng
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chào {displayName}, theo dõi tiến độ SLA và quản lý hoạt động tuyển dụng.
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 dark:hover:bg-emerald-700 transition"
          >
            <span>Quản lý phiên</span>
            <span>↗</span>
          </Link>
        </div>
      </div>

      {/* 4 Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Yêu cầu tuyển dụng cần duyệt */}
        <div
          onClick={() => setActiveTableTab('pending_jds')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'pending_jds'
              ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/50 dark:bg-[#1B212D]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-amber-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-amber-500/15 p-2 text-amber-600 dark:text-amber-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              Cần duyệt
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : pendingJds.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Yêu cầu tuyển dụng cần duyệt
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Từ Hiring Manager chờ HR hoàn thiện
            </p>
          </div>
        </div>

        {/* Metric 2: Các phiên sắp hết hạn (SLA < 5 ngày) */}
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
              Phiên sắp hết hạn SLA
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Thời hạn SLA còn dưới 5 ngày
            </p>
          </div>
        </div>

        {/* Metric 3: Số lượng phiên hoàn thành */}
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
              Hoàn thành
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : completedSessions.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Phiên đã hoàn thành
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Đạt đủ chỉ tiêu hoặc đóng phiên
            </p>
          </div>
        </div>

        {/* Metric 4: Số lượng phiên đã miss (trễ và chỉ tiêu không đủ) */}
        <div
          onClick={() => setActiveTableTab('missed')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'missed'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/50 dark:bg-[#1C2035]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-indigo-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-indigo-500/15 p-2 text-indigo-600 dark:text-indigo-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
              Đã miss
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : missedSessions.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Phiên đã miss SLA
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Trễ hạn SLA và chỉ tiêu chưa đạt
            </p>
          </div>
        </div>
      </div>

      {/* Detail Table / List Section */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs overflow-hidden">
        {/* Tab Header Toolbar */}
        <div className="border-b border-slate-200/80 dark:border-[#222E42] px-5 pt-3.5 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTableTab('expiring')}
              className={`pb-3 px-2 text-xs font-semibold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTableTab === 'expiring'
                  ? 'border-rose-600 text-rose-600 dark:border-rose-400 dark:text-rose-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Phiên sắp hết hạn (&lt; 5 ngày)</span>
              <span className="rounded-full bg-rose-500/15 px-1.5 py-0.2 text-[10px] font-bold text-rose-700 dark:text-rose-400">
                {expiringSoonSessions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('pending_jds')}
              className={`pb-3 px-2 text-xs font-semibold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTableTab === 'pending_jds'
                  ? 'border-amber-600 text-amber-600 dark:border-amber-400 dark:text-amber-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Yêu cầu cần duyệt</span>
              <span className="rounded-full bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                {pendingJds.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('missed')}
              className={`pb-3 px-2 text-xs font-semibold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTableTab === 'missed'
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Phiên đã miss</span>
              <span className="rounded-full bg-indigo-500/15 px-1.5 py-0.2 text-[10px] font-bold text-indigo-700 dark:text-indigo-400">
                {missedSessions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('completed')}
              className={`pb-3 px-2 text-xs font-semibold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTableTab === 'completed'
                  ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Phiên hoàn thành</span>
              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                {completedSessions.length}
              </span>
            </button>
          </div>

          <span className="text-[11px] text-slate-400 dark:text-slate-500 pb-3 hidden md:inline-block">
            Tự động tính toán &amp; validate SLA thời gian thực
          </span>
        </div>

        {/* Tab Content Tables (Avatar completely removed) */}
        <div className="overflow-x-auto">
          {/* TAB 1: Sắp hết hạn (SLA < 5 ngày) */}
          {activeTableTab === 'expiring' && (
            <SessionsTable
              sessions={expiringSoonSessions}
              emptyMessage="Không có phiên tuyển dụng nào sắp hết hạn SLA (dưới 5 ngày) trong khoảng thời gian này."
              now={now}
            />
          )}

          {/* TAB 2: Yêu cầu tuyển dụng cần duyệt */}
          {activeTableTab === 'pending_jds' && (
            <PendingJdsTable
              jds={pendingJds}
              emptyMessage="Hiện không có yêu cầu tuyển dụng nào cần duyệt."
            />
          )}

          {/* TAB 3: Phiên đã miss SLA */}
          {activeTableTab === 'missed' && (
            <SessionsTable
              sessions={missedSessions}
              emptyMessage="Không có phiên tuyển dụng nào bị trễ hạn SLA mà thiếu chỉ tiêu."
              now={now}
            />
          )}

          {/* TAB 4: Phiên hoàn thành */}
          {activeTableTab === 'completed' && (
            <SessionsTable
              sessions={completedSessions}
              emptyMessage="Chưa có phiên tuyển dụng nào hoàn thành trong khoảng thời gian này."
              now={now}
            />
          )}
        </div>
      </div>
    </main>
  )
}

function SessionsTable({
  sessions,
  emptyMessage,
  now,
}: {
  sessions: RecruitmentSession[]
  emptyMessage: string
  now: Date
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
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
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
          <th className="px-5 py-3.5">Vị trí tuyển dụng</th>
          <th className="px-4 py-3.5">HR Phụ trách</th>
          <th className="px-4 py-3.5">Tiến độ chỉ tiêu</th>
          <th className="px-4 py-3.5">Hạn SLA</th>
          <th className="px-4 py-3.5">Tình trạng SLA</th>
          <th className="px-5 py-3.5 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200/70 dark:divide-[#1C2638]">
        {sessions.map((s) => {
          const remainingDays = getSlaRemainingDays(s, now)
          const badge = getCountdownBadge(remainingDays)
          const hired = s.hired_count || 0
          const headcount = s.headcount || 1
          const progressPercent = Math.min(
            100,
            Math.round((hired / headcount) * 100),
          )

          return (
            <tr
              key={s.id}
              className="hover:bg-slate-50/50 dark:hover:bg-[#182235]/60 transition duration-100"
            >
              {/* Position Name (Avatar removed) */}
              <td className="px-5 py-3.5">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 block text-[13px]">
                    {s.jd_role || 'Vị trí tuyển dụng'}
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    {s.jd_level && (
                      <span className="rounded bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.2 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        {s.jd_level}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                      #{s.intake_code || s.id.slice(0, 8)}
                    </span>
                  </div>
                </div>
              </td>

              {/* Assigned HR (Avatar removed) */}
              <td className="px-4 py-3.5">
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {s.assigned_hr_name || (
                    <i className="text-slate-400">Chưa gán HR</i>
                  )}
                </span>
              </td>

              {/* Progress */}
              <td className="px-4 py-3.5 min-w-[140px]">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {hired}/{headcount} đã tuyển
                  </span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-[#1E293B] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      progressPercent >= 100
                        ? 'bg-emerald-500'
                        : remainingDays !== null && remainingDays < 0
                          ? 'bg-rose-500'
                          : 'bg-emerald-600'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </td>

              {/* SLA Due Date */}
              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400 font-mono text-xs">
                {formatDate(s.sla_due_at || s.application_deadline)}
              </td>

              {/* SLA Countdown Badge */}
              <td className="px-4 py-3.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badge.cls}`}
                >
                  {badge.text}
                </span>
              </td>

              {/* Action Link */}
              <td className="px-5 py-3.5 text-right">
                <Link
                  to="/recruitment-sessions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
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

function PendingJdsTable({
  jds,
  emptyMessage,
}: {
  jds: HmJd[]
  emptyMessage: string
}) {
  if (jds.length === 0) {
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
          <th className="px-5 py-3.5">Vị trí yêu cầu</th>
          <th className="px-4 py-3.5">Hiring Manager</th>
          <th className="px-4 py-3.5">Ngày gửi yêu cầu</th>
          <th className="px-4 py-3.5">Trạng thái</th>
          <th className="px-5 py-3.5 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200/70 dark:divide-[#1C2638]">
        {jds.map((j) => (
          <tr
            key={j.id}
            className="hover:bg-slate-50/50 dark:hover:bg-[#182235]/60 transition duration-100"
          >
            {/* Role Title (Avatar removed) */}
            <td className="px-5 py-3.5">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100 block text-[13px]">
                  {j.role || 'Yêu cầu tuyển dụng'}
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  {j.level && (
                    <span className="rounded bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.2 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      {j.level}
                    </span>
                  )}
                  {j.work_location && (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {j.work_location}
                    </span>
                  )}
                </div>
              </div>
            </td>

            {/* Creator / Hiring Manager */}
            <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
              {j.created_by || 'Hiring Manager'}
            </td>

            {/* Created date */}
            <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400 font-mono text-xs">
              {formatDate(j.created_at)}
            </td>

            {/* Status */}
            <td className="px-4 py-3.5">
              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 border border-amber-500/30 uppercase tracking-wider">
                Chờ duyệt &amp; bổ sung
              </span>
            </td>

            {/* Action */}
            <td className="px-5 py-3.5 text-right">
              <Link
                to="/job-descriptions"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold shadow-xs transition"
              >
                Phê duyệt &amp; Hoàn thiện ↗
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

