import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { hmJdApi } from '@/infrastructure/services/hmJdApi'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import type { HmJd } from '@/domain/models/HmJd'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'
import CreateJdModal from '@/presentation/features/hiring-manager/components/CreateJdModal'
import { HmJdDialog } from '@/presentation/features/hiring-manager/jd/HmJdPage'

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

const JD_STATUS_MAP: Record<string, { label: string; badgeCls: string }> = {
  COMPLETED: {
    label: 'Đã hoàn thiện',
    badgeCls:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
  },
  APPROVED: {
    label: 'Đã duyệt',
    badgeCls:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
  },
  PENDING_COMPLETION: {
    label: 'Chờ HR bổ sung',
    badgeCls:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20',
  },
  PENDING_HR: {
    label: 'Chờ HR xử lý',
    badgeCls:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20',
  },
  PENDING: {
    label: 'Chờ duyệt',
    badgeCls:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20',
  },
  DRAFT: {
    label: 'Bản nháp',
    badgeCls:
      'bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20',
  },
  REJECTED: {
    label: 'Đã từ chối',
    badgeCls:
      'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20',
  },
  REQUESTED_CHANGES: {
    label: 'Cần chỉnh sửa',
    badgeCls:
      'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20',
  },
}

export default function HiringManagerDashboard() {
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [activeTableTab, setActiveTableTab] = useState<
    'active' | 'jds' | 'completed'
  >('active')
  const [isCreateJdOpen, setIsCreateJdOpen] = useState(false)
  const [selectedJdId, setSelectedJdId] = useState<string | null>(null)
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null)

  // Query Recruitment Sessions
  const sessionsQuery = useQuery({
    queryKey: ['hm-dashboard-sessions'],
    queryFn: ({ signal }) =>
      recruitmentSessionRepository.list({ page_size: 100 }, signal),
    staleTime: 60000,
  })

  // Query JDs authored by HM
  const jdsQuery = useQuery({
    queryKey: ['hm-dashboard-jds'],
    queryFn: ({ signal }) =>
      hmJdApi.list({ page: 1, page_size: 100, search: '' }, signal),
    staleTime: 60000,
  })

  const isLoading = sessionsQuery.isLoading || jdsQuery.isLoading
  const now = useMemo(() => new Date(), [])

  // Relevant sessions for HM
  const hmSessions = useMemo(() => {
    const items = sessionsQuery.data?.items || []
    if (!user) return items
    const matched = items.filter(
      (s) =>
        s.hiring_manager_id === user.id ||
        (user.fullname && s.hiring_manager_name === user.fullname),
    )
    return matched.length > 0 ? matched : items
  }, [sessionsQuery.data?.items, user])

  // Filter sessions by selected time period
  const filteredSessions = useMemo(() => {
    if (period === 'all') return hmSessions
    return hmSessions.filter(
      (s) =>
        isInTimePeriod(s.created_at, period, now) ||
        isInTimePeriod(s.sla_due_at, period, now) ||
        isInTimePeriod(s.application_deadline, period, now) ||
        isInTimePeriod(s.updated_at, period, now),
    )
  }, [hmSessions, period, now])

  // Filter JDs by period
  const filteredJds = useMemo(() => {
    const list = jdsQuery.data?.items || []
    if (period === 'all') return list
    return list.filter(
      (j) =>
        isInTimePeriod(j.created_at, period, now) ||
        isInTimePeriod(j.updated_at, period, now),
    )
  }, [jdsQuery.data?.items, period, now])

  // 1. Vị trí đang mở tuyển
  const activeSessions = useMemo(() => {
    return filteredSessions.filter((s) => s.status === 'OPEN')
  }, [filteredSessions])

  // 2. Vị trí đã tuyển đủ hoặc đóng
  const completedSessions = useMemo(() => {
    return filteredSessions.filter(
      (s) =>
        s.status === 'CLOSED' ||
        (s.headcount > 0 && s.hired_count >= s.headcount),
    )
  }, [filteredSessions])

  // Metric counts
  const totalHeadcount = useMemo(() => {
    return filteredSessions.reduce((acc, s) => acc + (s.headcount || 0), 0)
  }, [filteredSessions])

  const totalOpenHeadcount = useMemo(() => {
    return activeSessions.reduce((acc, s) => acc + (s.headcount || 0), 0)
  }, [activeSessions])

  const totalHired = useMemo(() => {
    return filteredSessions.reduce((acc, s) => acc + (s.hired_count || 0), 0)
  }, [filteredSessions])

  const fillRate = useMemo(() => {
    if (totalHeadcount === 0) return 0
    return Math.min(100, Math.round((totalHired / totalHeadcount) * 100))
  }, [totalHired, totalHeadcount])

  const totalPendingCv = useMemo(() => {
    return activeSessions.reduce((acc, s) => acc + (s.pending_cv_count || 0), 0)
  }, [activeSessions])

  const totalCv = useMemo(() => {
    return activeSessions.reduce((acc, s) => acc + (s.total_cv_count || 0), 0)
  }, [activeSessions])

  // JD Status Breakdown
  const jdStatusBreakdown = useMemo(() => {
    let completed = 0
    let pendingHr = 0
    let draft = 0
    let rejected = 0

    filteredJds.forEach((j) => {
      if (j.status === 'COMPLETED' || j.status === 'APPROVED') {
        completed++
      } else if (
        j.status === 'PENDING_COMPLETION' ||
        j.status === 'PENDING_HR' ||
        j.status === 'PENDING'
      ) {
        pendingHr++
      } else if (j.status === 'DRAFT') {
        draft++
      } else if (
        j.status === 'REJECTED' ||
        j.status === 'REQUESTED_CHANGES'
      ) {
        rejected++
      } else {
        draft++
      }
    })

    return [
      {
        key: 'completed',
        label: 'Đã hoàn thiện',
        count: completed,
        color: '#10B981',
        dotClass: 'bg-emerald-500',
      },
      {
        key: 'pending_hr',
        label: 'Chờ HR bổ sung',
        count: pendingHr,
        color: '#F59E0B',
        dotClass: 'bg-amber-500',
      },
      {
        key: 'draft',
        label: 'Bản nháp',
        count: draft,
        color: '#0EA5E9',
        dotClass: 'bg-sky-500',
      },
      {
        key: 'rejected',
        label: 'Cần chỉnh sửa',
        count: rejected,
        color: '#F43F5E',
        dotClass: 'bg-rose-500',
      },
    ]
  }, [filteredJds])

  const totalJdsCount = filteredJds.length

  // Slices for Donut Chart
  const donutSlices = useMemo(() => {
    const radius = 54
    const circumference = 2 * Math.PI * radius
    const nonZeroCount = jdStatusBreakdown.filter((s) => s.count > 0).length
    const gap = nonZeroCount > 1 ? 4 : 0

    let accumulatedOffset = 0
    return jdStatusBreakdown.map((slice) => {
      const percentage =
        totalJdsCount > 0
          ? Math.round((slice.count / totalJdsCount) * 100)
          : 0
      const arcLength =
        totalJdsCount > 0 ? (slice.count / totalJdsCount) * circumference : 0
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
  }, [jdStatusBreakdown, totalJdsCount])

  const hoveredSlice = useMemo(() => {
    if (!hoveredSliceKey) return null
    return donutSlices.find((s) => s.key === hoveredSliceKey) || null
  }, [hoveredSliceKey, donutSlices])

  return (
    <main className="ws-page font-sans space-y-6">
      {/* Controls & Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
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

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsCreateJdOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold shadow-xs transition"
          >
            <span>＋ Tạo JD mới</span>
          </button>

          <Link
            to="/dashboard"
            search={{ section: 'requests' }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-xs hover:bg-slate-50 dark:hover:bg-[#1B212D] transition"
          >
            <span>Quản lý JD</span>
            <span>↗</span>
          </Link>
        </div>
      </div>

      {/* 4 Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Vị trí đang mở */}
        <div
          onClick={() => setActiveTableTab('active')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'active'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/50 dark:bg-[#132523]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-emerald-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-emerald-500/15 p-2 text-emerald-600 dark:text-emerald-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Đang mở
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : activeSessions.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Vị trí đang mở tuyển
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {totalOpenHeadcount} chỉ tiêu nhân sự đang mở
            </p>
          </div>
        </div>

        {/* Metric 2: Tiến độ tuyển dụng */}
        <div
          onClick={() => setActiveTableTab('completed')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'completed'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/50 dark:bg-[#1C2035]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-indigo-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-indigo-500/15 p-2 text-indigo-600 dark:text-indigo-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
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
              Đạt {fillRate}% chỉ tiêu đợt tuyển
            </p>
          </div>
        </div>

        {/* Metric 3: Hồ sơ CV cần duyệt */}
        <div
          onClick={() => setActiveTableTab('active')}
          className="cursor-pointer rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs hover:border-amber-500/50 hover:-translate-y-0.5 transition-all duration-200 select-none"
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-amber-500/15 p-2 text-amber-600 dark:text-amber-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              {totalPendingCv} chờ kiểm tra
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : totalCv}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Hồ sơ ứng viên tiếp nhận
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Phối hợp cùng HR đánh giá và duyệt CV
            </p>
          </div>
        </div>

        {/* Metric 4: Yêu cầu JD chuyên môn */}
        <div
          onClick={() => setActiveTableTab('jds')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'jds'
              ? 'border-purple-500 ring-2 ring-purple-500/20 bg-purple-50/50 dark:bg-[#201A2C]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-purple-500/50 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-purple-500/15 p-2 text-purple-600 dark:text-purple-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-purple-500/10 dark:bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:text-purple-400 uppercase tracking-wider">
              {totalJdsCount} JD
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : totalJdsCount}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Yêu cầu JD của tôi
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Xây dựng yêu cầu chuyên môn vị trí
            </p>
          </div>
        </div>
      </div>

      {/* Middle Section: Donut Chart & Hiring Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Card (5 cols): JD Status Donut Chart */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#1E2638]">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cơ cấu trạng thái JD
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Tình trạng xét duyệt và hoàn thiện các yêu cầu tuyển dụng
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Tổng {totalJdsCount} JD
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
                          {hoveredSlice.count} JD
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
                          {totalJdsCount}
                        </text>
                        <text
                          x="90"
                          y="102"
                          textAnchor="middle"
                          className="text-[10px] font-semibold tracking-wider fill-slate-400 dark:fill-slate-500 uppercase font-sans"
                        >
                          Yêu cầu JD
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

        {/* Right Card (7 cols): Tiến độ theo từng vị trí tuyển dụng */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#1E2638]">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Tiến độ tuyển dụng theo vị trí
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Tỷ lệ đạt chỉ tiêu và phân công chuyên viên HR phụ trách
                </p>
              </div>
              <Link
                to="/recruitment-sessions"
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                Xem tất cả ↗
              </Link>
            </div>

            {/* List of active positions */}
            <div className="mt-4 space-y-3.5">
              {activeSessions.length === 0 ? (
                <div className="py-12 text-center text-slate-400 dark:text-slate-500 text-xs">
                  Hiện chưa có vị trí nào đang mở tuyển trong khoảng thời gian này.
                </div>
              ) : (
                activeSessions.slice(0, 4).map((s) => {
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
                              HR:{' '}
                              <strong className="text-slate-700 dark:text-slate-300 font-medium">
                                {s.assigned_hr_name || 'Chưa gán'}
                              </strong>
                            </span>
                            <span>•</span>
                            <span>{s.pending_cv_count || 0} hồ sơ chờ duyệt</span>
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
                            Chỉ tiêu: {hired}/{headcount} người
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
              Tổng số đợt mở tuyển: <strong>{activeSessions.length}</strong>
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
              onClick={() => setActiveTableTab('active')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'active'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Vị trí đang mở ({activeSessions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('jds')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'jds'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Yêu cầu JD của tôi ({filteredJds.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTableTab('completed')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTableTab === 'completed'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1B212D]'
              }`}
            >
              Vị trí đã hoàn thành ({completedSessions.length})
            </button>
          </div>
        </div>

        {/* Tab Content Tables */}
        <div className="overflow-x-auto">
          {activeTableTab === 'active' && (
            <ActiveSessionsTable
              sessions={activeSessions}
              now={now}
              emptyMessage="Không có vị trí tuyển dụng nào đang mở trong khoảng thời gian này."
            />
          )}

          {activeTableTab === 'jds' && (
            <HmJdsTable
              jds={filteredJds}
              emptyMessage="Chưa có yêu cầu JD nào trong khoảng thời gian này."
              onSelectJd={(id) => setSelectedJdId(id)}
            />
          )}

          {activeTableTab === 'completed' && (
            <ActiveSessionsTable
              sessions={completedSessions}
              now={now}
              emptyMessage="Chưa có vị trí tuyển dụng nào đã hoàn thành chỉ tiêu."
            />
          )}
        </div>
      </div>

      {/* Create JD Modal */}
      {isCreateJdOpen && (
        <CreateJdModal
          isOpen={isCreateJdOpen}
          onClose={() => setIsCreateJdOpen(false)}
          onSuccess={() => {
            jdsQuery.refetch()
            setIsCreateJdOpen(false)
          }}
        />
      )}

      {/* View JD Modal if clicked */}
      {selectedJdId && (
        <HmJdDialog
          id={selectedJdId}
          onClose={() => setSelectedJdId(null)}
          onSaved={() => {
            jdsQuery.refetch()
            setSelectedJdId(null)
          }}
        />
      )}
    </main>
  )
}

function ActiveSessionsTable({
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
          <th className="px-4 py-3.5">HR phụ trách</th>
          <th className="px-4 py-3.5">Chỉ tiêu / Tiến độ</th>
          <th className="px-4 py-3.5">Hồ sơ ứng viên</th>
          <th className="px-4 py-3.5">Hạn SLA</th>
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
                <div className="flex flex-wrap gap-1 max-w-[200px]">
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

              {/* Assigned HR */}
              <td className="px-4 py-3.5">
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {s.assigned_hr_name || (
                    <i className="text-slate-400">Chưa gán HR</i>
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
                    <span className="rounded-full bg-amber-500/10 px-1.5 py-0.2 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      ({s.pending_cv_count} chờ)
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

function HmJdsTable({
  jds,
  emptyMessage,
  onSelectJd,
}: {
  jds: HmJd[]
  emptyMessage: string
  onSelectJd: (id: string) => void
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
          <th className="px-4 py-3.5">Kỹ năng trọng tâm</th>
          <th className="px-4 py-3.5">Kinh nghiệm</th>
          <th className="px-4 py-3.5">Trạng thái</th>
          <th className="px-4 py-3.5">Cập nhật</th>
          <th className="px-5 py-3.5 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-[#1C2638]">
        {jds.map((jd) => {
          const statusCfg = JD_STATUS_MAP[jd.status] || {
            label: jd.status,
            badgeCls: 'bg-slate-100 text-slate-700',
          }

          return (
            <tr
              key={jd.id}
              className="hover:bg-slate-50/50 dark:hover:bg-[#182235]/60 transition duration-100"
            >
              {/* Role & Level */}
              <td className="px-5 py-3.5">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectJd(jd.id)}
                    className="font-semibold text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 text-[13px] text-left block"
                  >
                    {jd.role}
                  </button>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="rounded bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      {jd.level || 'Chưa có cấp bậc'}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                      #{jd.id.slice(0, 8)}
                    </span>
                  </div>
                </div>
              </td>

              {/* Skills */}
              <td className="px-4 py-3.5">
                <div className="flex flex-wrap gap-1 max-w-[220px]">
                  {(jd.skills || []).slice(0, 3).map((sk) => (
                    <span
                      key={sk}
                      className="rounded bg-slate-100 dark:bg-[#1E293B] px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-300"
                    >
                      {sk}
                    </span>
                  ))}
                  {(jd.skills || []).length > 3 && (
                    <span className="rounded bg-slate-100 dark:bg-[#1E293B] px-1 py-0.5 text-[10px] text-slate-500">
                      +{(jd.skills || []).length - 3}
                    </span>
                  )}
                  {(!jd.skills || jd.skills.length === 0) && (
                    <span className="text-slate-400 text-[11px]">Chưa thêm</span>
                  )}
                </div>
              </td>

              {/* Experience */}
              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                {jd.min_experience_months == null
                  ? 'Không bắt buộc'
                  : jd.min_experience_months === 0
                    ? 'Fresher / Mới tốt nghiệp'
                    : `${jd.min_experience_months} tháng`}
              </td>

              {/* Status */}
              <td className="px-4 py-3.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${statusCfg.badgeCls}`}
                >
                  {statusCfg.label}
                </span>
              </td>

              {/* Date */}
              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400 font-mono text-xs">
                {formatDate(jd.updated_at || jd.created_at)}
              </td>

              {/* Actions */}
              <td className="px-5 py-3.5 text-right">
                <button
                  type="button"
                  onClick={() => onSelectJd(jd.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#1B212D] hover:bg-slate-50 dark:hover:bg-[#252E3E] text-slate-700 dark:text-slate-200 px-3 py-1.5 text-xs font-semibold shadow-xs transition"
                >
                  Xem JD
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

