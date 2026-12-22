// Dashboard tổng quan và theo dõi KPI dành cho HR Manager.
import { useState, useMemo, useRef } from 'react'
import { GradientKpiGrid } from './shared/GradientKpiGrid'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import ResourceAllocation from '../../process-intelligence/ResourceAllocation'
import { Distribution } from '../../process-intelligence/AllocationCharts'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import type { JD } from '@/domain/models/JD'
import { GmailSyncBar } from '../../recruitment-sessions/components/GmailSyncBar'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'
import {
  DataTablePagination,
  useClientPagination,
} from '@/presentation/components/table'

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
      text: 'Chưa đặt hạn',
      cls: 'bg-slate-500/10 text-slate-500 border border-slate-500/20',
    }
  }
  if (days < 0) {
    return {
      text: `Quá hạn ${Math.abs(days)} ngày`,
      cls: 'bg-rose-500/15 text-rose-700 border border-rose-500/30',
    }
  }
  if (days === 0) {
    return {
      text: 'Hết hạn hôm nay',
      cls: 'bg-rose-500/15 text-rose-700 border border-rose-500/30 animate-pulse',
    }
  }
  if (days <= 2) {
    return {
      text: `Còn ${days} ngày (Khẩn)`,
      cls: 'bg-rose-500/15 text-rose-700 border border-rose-500/30',
    }
  }
  if (days <= 5) {
    return {
      text: `Còn ${days} ngày`,
      cls: 'bg-amber-500/15 text-amber-700 border border-amber-500/30',
    }
  }
  return {
    text: `Còn ${days} ngày`,
    cls: 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30',
  }
}

export default function HrManagerDashboard() {
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [assignedHr, setAssignedHr] = useState('all')
  const [activeTableTab, setActiveTableTab] = useState<
    'all' | 'expiring' | 'pending_jds' | 'missed' | 'completed'
  >('all')
  const listSectionRef = useRef<HTMLElement>(null)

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

  const groups = [
    {
      id: 'pending_jds',
      title: 'Yêu cầu tuyển dụng cần duyệt',
      hint: 'JD chờ xử lý',
      color: 'blue',
      count: pendingJds.length,
    },
    {
      id: 'expiring',
      title: 'Phiên sắp hết hạn',
      hint: 'Còn 0–5 ngày',
      color: 'amber',
      count: expiringSoonSessions.length,
    },
    {
      id: 'completed',
      title: 'Phiên đã hoàn thành',
      hint: 'Đủ chỉ tiêu hoặc đã đóng',
      color: 'green',
      count: completedSessions.length,
    },
    {
      id: 'missed',
      title: 'Phiên đã trễ hạn',
      hint: 'Quá hạn, chưa đủ chỉ tiêu',
      color: 'rose',
      count: missedSessions.length,
    },
  ] as const
  const palette = ['#4c82e8', '#edaa42', '#24b49b', '#dc6583']
  const names = ['Đang tuyển', 'Sắp hết hạn', 'Hoàn thành', 'Trễ hạn']
  const done = new Set(completedSessions.map((s) => s.id))
  const late = new Set(missedSessions.map((s) => s.id))
  const near = new Set(expiringSoonSessions.map((s) => s.id))
  const bucket = (id: string) =>
    done.has(id) ? 2 : late.has(id) ? 3 : near.has(id) ? 1 : 0
  const counts = [0, 0, 0, 0]
  filteredSessions.forEach((s) => counts[bucket(s.id)]++)
  const lists = {
    all: filteredSessions,
    expiring: expiringSoonSessions,
    missed: missedSessions,
    completed: completedSessions,
  }
  const hrOptions = new Map<string, string>()
  for (const session of filteredSessions) {
    if (session.assigned_hr_id) {
      hrOptions.set(
        session.assigned_hr_id,
        session.assigned_hr_name || 'Chưa rõ tên HR',
      )
    }
  }
  const hrFilter =
    assignedHr === 'unassigned' || hrOptions.has(assignedHr)
      ? assignedHr
      : 'all'
  const tableSessions =
    activeTableTab === 'pending_jds'
      ? []
      : lists[activeTableTab].filter(
          (session) =>
            hrFilter === 'all' ||
            (hrFilter === 'unassigned'
              ? !session.assigned_hr_id
              : session.assigned_hr_id === hrFilter),
        )
  const activeTotal =
    activeTableTab === 'pending_jds'
      ? pendingJds.length
      : tableSessions.length
  const pagination = useClientPagination(activeTotal, 8)
  const pagedPendingJds = pagination.slice(pendingJds)
  const pagedSessions = pagination.slice(tableSessions)
  const selectTableTab = (
    tabId: 'all' | 'expiring' | 'pending_jds' | 'missed' | 'completed',
    shouldScroll = false,
  ) => {
    setActiveTableTab(tabId)
    pagination.resetPage()
    if (shouldScroll) {
      listSectionRef.current?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }
  const group = groups.find((g) => g.id === activeTableTab)
  return (
    <ResourceAllocation
      overview={(risk) => (
        <main className="ws-page hr-overview flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link
              to="/recruitment-sessions"
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-200 dark:hover:bg-[#1C2638]"
            >
              Quản lý phiên
            </Link>
            <select
              aria-label="Khoảng thời gian"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value as TimePeriod)
                pagination.resetPage()
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-teal-500 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-200"
            >
              <option value="week">Tuần này</option>
              <option value="month">Tháng này</option>
              <option value="year">Năm nay</option>
              <option value="all">Tất cả</option>
            </select>
          </div>
          {(sessionsQuery.isError || jdsQuery.isError) && (
            <p role="alert">
              Không tải được danh sách tuyển dụng.{' '}
              <button
                onClick={() => {
                  void sessionsQuery.refetch()
                  void jdsQuery.refetch()
                }}
              >
                Thử lại
              </button>
            </p>
          )}
          <GradientKpiGrid
            items={groups.map((g) => ({
              id: g.id,
              title: g.title,
              value:
                isLoading ||
                (g.id === 'pending_jds'
                  ? jdsQuery.isError
                  : sessionsQuery.isError)
                  ? '—'
                  : g.count,
              note: `${g.hint} · Xem danh sách`,
              icon:
                g.id === 'pending_jds'
                  ? 'file'
                  : g.id === 'completed'
                    ? 'check'
                    : 'clock',
              color: g.color,
              active: activeTableTab === g.id,
              onClick: () => selectTableTab(g.id, true),
            }))}
          />
          <GmailSyncBar canReconnect />
          {risk}
          <div className="grid charts">
            <section className="card">
              <h2>Tình trạng phiên tuyển dụng</h2>
              <Distribution
                rows={names.map((label, i) => ({
                  label,
                  value: counts[i],
                  color: palette[i],
                }))}
                unit="Tổng phiên"
              />
            </section>
            <section className="card">
              <h2>Tiến độ tuyển dụng theo vị trí</h2>
              <div className="bars">
                {filteredSessions.slice(0, 6).map((s) => (
                  <div className="barrow" key={s.id}>
                    <span>{s.jd_role}</span>
                    <div className="track">
                      <i
                        style={{
                          width:
                            Math.min(
                              100,
                              (s.hired_count / Math.max(1, s.headcount)) * 100,
                            ) + '%',
                          background: palette[bucket(s.id)],
                        }}
                      />
                    </div>
                    <b>
                      {s.hired_count}/{s.headcount}
                    </b>
                  </div>
                ))}
                {!filteredSessions.length && (
                  <p className="empty">Chưa có dữ liệu phiên.</p>
                )}
              </div>
            </section>
          </div>
          <section ref={listSectionRef} className="card scroll-mt-4">
            <h2>{group?.title ?? 'Danh sách phiên tuyển dụng'}</h2>
            <div className="filters">
              <button
                className={activeTableTab === 'all' ? 'active' : ''}
                onClick={() => selectTableTab('all')}
              >
                Tất cả phiên
              </button>
              {groups.map((g) => (
                <button
                  key={g.id}
                  className={activeTableTab === g.id ? 'active' : ''}
                  onClick={() => selectTableTab(g.id)}
                >
                  {g.title}
                </button>
              ))}
            </div>
            {activeTableTab !== 'pending_jds' && (
              <div className="overview-hr-filter">
                <label>
                  HR phụ trách
                  <select
                    value={hrFilter}
                    onChange={(event) => {
                    setAssignedHr(event.target.value)
                    pagination.resetPage()
                  }}
                  >
                    <option value="all">Tất cả HR</option>
                    {[...hrOptions.entries()]
                      .sort(([, a], [, b]) => a.localeCompare(b, 'vi'))
                      .map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    <option value="unassigned">Chưa phân công</option>
                  </select>
                </label>
                <span className="muted">{tableSessions.length} phiên</span>
              </div>
            )}
            <div className="tablewrap">
              {activeTableTab === 'pending_jds' ? (
                <PendingJdsTable
                  jds={pagedPendingJds}
                  emptyMessage="Không có yêu cầu phù hợp."
                />
              ) : (
                <SessionsTable
                  sessions={pagedSessions}
                  now={now}
                  emptyMessage="Không có phiên phù hợp."
                />
              )}
            </div>
            {activeTotal > 0 && (
              <DataTablePagination
                page={pagination.safePage}
                pageSize={pagination.pageSize}
                total={activeTotal}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                label={activeTableTab === 'pending_jds' ? 'yêu cầu' : 'phiên'}
                className="rounded-b-xl mt-2"
              />
            )}
          </section>
        </main>
      )}
    />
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
      <div className="py-12 px-6 text-center text-slate-400 text-xs">
        <svg
          className="mx-auto h-8 w-8 text-slate-300 mb-2"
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
    <table
      aria-label="Danh sách phiên tuyển dụng"
      className="w-full text-left text-xs border-collapse"
    >
      <thead>
        <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-900">
          <th className="px-5 py-3.5">Vị trí tuyển dụng</th>
          <th className="px-4 py-3.5">HR Phụ trách</th>
          <th className="px-4 py-3.5">Tiến độ chỉ tiêu</th>
          <th className="px-4 py-3.5">Hạn hoàn thành</th>
          <th className="px-4 py-3.5">Tình trạng hạn</th>
          <th className="px-5 py-3.5 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200/70">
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
              className="hover:bg-slate-50/50 transition duration-100"
            >
              {/* Position Name (Avatar removed) */}
              <td className="px-5 py-3.5">
                <div>
                  <span className="font-semibold text-slate-900 block text-[13px]">
                    {s.jd_role || 'Vị trí tuyển dụng'}
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    {s.jd_level && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                        {s.jd_level}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-slate-400">
                      #{s.intake_code || s.id.slice(0, 8)}
                    </span>
                  </div>
                </div>
              </td>

              {/* Assigned HR (Avatar removed) */}
              <td className="px-4 py-3.5">
                <span className="text-slate-700 font-medium">
                  {s.assigned_hr_name || (
                    <i className="text-slate-400">Chưa gán HR</i>
                  )}
                </span>
              </td>

              {/* Progress */}
              <td className="px-4 py-3.5 min-w-[140px]">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-medium text-slate-600">
                    {hired}/{headcount} đã tuyển
                  </span>
                  <span className="font-bold text-slate-700">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all bg-emerald-600"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </td>

              {/* SLA Due Date */}
              <td className="px-4 py-3.5 text-slate-600 font-mono text-xs">
                {formatDate(s.sla_due_at || s.application_deadline)}
              </td>

              {/* SLA Countdown Badge */}
              <td className="px-4 py-3.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-500/20 uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {badge.text}
                </span>
              </td>

              {/* Action Button */}
              <td className="px-5 py-3.5 text-right">
                <Link
                  to="/recruitment-sessions/$sessionId"
                  params={{ sessionId: s.id }}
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

function PendingJdsTable({
  jds,
  emptyMessage,
}: {
  jds: JD[]
  emptyMessage: string
}) {
  if (jds.length === 0) {
    return (
      <div className="py-12 px-6 text-center text-slate-400 text-xs">
        <svg
          className="mx-auto h-8 w-8 text-slate-300 mb-2"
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
        <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-900">
          <th className="px-5 py-3.5">Vị trí yêu cầu</th>
          <th className="px-4 py-3.5">Hiring Manager</th>
          <th className="px-4 py-3.5">Ngày gửi yêu cầu</th>
          <th className="px-4 py-3.5">Trạng thái</th>
          <th className="px-5 py-3.5 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200/70">
        {jds.map((j) => (
          <tr
            key={j.id}
            className="hover:bg-slate-50/50 transition duration-100"
          >
            {/* Role Title (Avatar removed) */}
            <td className="px-5 py-3.5">
              <div>
                <span className="font-semibold text-slate-900 block text-[13px]">
                  {j.role || 'Yêu cầu tuyển dụng'}
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  {j.level && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                      {j.level}
                    </span>
                  )}
                  {j.work_location && (
                    <span className="text-[11px] text-slate-400">
                      {j.work_location}
                    </span>
                  )}
                </div>
              </div>
            </td>

            {/* Creator / Hiring Manager */}
            <td className="px-4 py-3.5 text-slate-700">
              {j.created_by || 'Hiring Manager'}
            </td>

            {/* Created date */}
            <td className="px-4 py-3.5 text-slate-500 font-mono text-xs">
              {formatDate(j.created_at)}
            </td>

            {/* Status */}
            <td className="px-4 py-3.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-500/20 uppercase tracking-wider">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Chờ duyệt &amp; bổ sung
              </span>
            </td>

            {/* Action */}
            <td className="px-5 py-3.5 text-right">
              <Link
                to="/job-descriptions"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold shadow-xs transition"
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
