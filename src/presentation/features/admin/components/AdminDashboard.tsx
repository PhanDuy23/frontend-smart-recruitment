import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useUsersList } from '@/presentation/hooks/users/useUsersManagement'
import type { User } from '@/domain/models/Users'
import CreateUserModal from './CreateUserModal'

export type TimePeriod = 'week' | 'month' | 'year' | 'all'

const ROLE_CONFIG: Record<
  string,
  { label: string; badgeClass: string; barClass: string; icon: string; color: string }
> = {
  admin: {
    label: 'Quản trị viên',
    badgeClass:
      'bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20',
    barClass: 'bg-rose-500',
    icon: '🛡️',
    color: '#F43F5E',
  },
  hr_manager: {
    label: 'Trưởng phòng HR',
    badgeClass:
      'bg-purple-500/10 dark:bg-purple-500/15 text-purple-700 dark:text-purple-400 border border-purple-500/20',
    barClass: 'bg-purple-500',
    icon: '💼',
    color: '#8B5CF6',
  },
  hr: {
    label: 'Chuyên viên HR',
    badgeClass:
      'bg-sky-500/10 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/20',
    barClass: 'bg-sky-500',
    icon: '👥',
    color: '#0EA5E9',
  },
  hiring_manager: {
    label: 'Quản lý tuyển dụng',
    badgeClass:
      'bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20',
    barClass: 'bg-amber-500',
    icon: '🎯',
    color: '#F59E0B',
  },
  technical_interviewer: {
    label: 'Phỏng vấn kỹ thuật',
    badgeClass:
      'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
    barClass: 'bg-emerald-500',
    icon: '💻',
    color: '#10B981',
  },
}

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

export default function AdminDashboard() {
  const { user } = useAuth()
  const [period, setPeriod] = useState<TimePeriod>('all')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [hoveredRole, setHoveredRole] = useState<string | null>(null)

  // Query users
  const { data, isLoading } = useUsersList({
    page: 1,
    page_size: 100,
  })

  const allUsers: User[] = useMemo(() => data?.data || [], [data?.data])
  const totalCount = data?.pagination?.total ?? allUsers.length
  const now = useMemo(() => new Date(), [])

  // Filter users created in period
  const usersInPeriod = useMemo(() => {
    if (period === 'all') return allUsers
    return allUsers.filter((u) => isInTimePeriod(u.created_at, period, now))
  }, [allUsers, period, now])

  // Key metrics
  const activeUsers = useMemo(
    () => allUsers.filter((u) => u.is_active),
    [allUsers],
  )
  const inactiveUsers = useMemo(
    () => allUsers.filter((u) => !u.is_active),
    [allUsers],
  )
  const adminUsers = useMemo(
    () => allUsers.filter((u) => u.role === 'admin'),
    [allUsers],
  )

  const activeRate = useMemo(() => {
    if (totalCount === 0) return 100
    return Math.round((activeUsers.length / totalCount) * 100)
  }, [activeUsers.length, totalCount])

  // Role Breakdown counts
  const roleBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      admin: 0,
      hr_manager: 0,
      hr: 0,
      hiring_manager: 0,
      technical_interviewer: 0,
    }
    allUsers.forEach((u) => {
      const roleKey = (u.role || '').toLowerCase()
      if (counts[roleKey] !== undefined) {
        counts[roleKey] += 1
      }
    })
    return counts
  }, [allUsers])

  // Pie / Donut chart slices calculation
  const pieSlices = useMemo(() => {
    const list = Object.entries(ROLE_CONFIG).map(([roleKey, cfg]) => {
      const count = roleBreakdown[roleKey] || 0
      const percentage =
        totalCount > 0 ? Math.round((count / totalCount) * 100) : 0
      return {
        key: roleKey,
        label: cfg.label,
        count,
        percentage,
        color: cfg.color,
        icon: cfg.icon,
      }
    })

    const radius = 54
    const circumference = 2 * Math.PI * radius // ~339.292
    const nonZeroCount = list.filter((s) => s.count > 0).length
    const gap = nonZeroCount > 1 ? 4 : 0

    let accumulatedOffset = 0
    return list.map((slice) => {
      const arcLength =
        totalCount > 0 ? (slice.count / totalCount) * circumference : 0
      const visibleLength = Math.max(0, arcLength - gap)
      const dashArray = `${visibleLength} ${Math.max(0, circumference - visibleLength)}`
      const dashOffset = -accumulatedOffset
      accumulatedOffset += arcLength

      return {
        ...slice,
        dashArray,
        dashOffset,
        arcLength,
      }
    })
  }, [roleBreakdown, totalCount])

  const hoveredSlice = useMemo(() => {
    if (!hoveredRole) return null
    return pieSlices.find((s) => s.key === hoveredRole) || null
  }, [hoveredRole, pieSlices])

  const displayName =
    user?.fullname || user?.firstName || user?.username || 'Quản trị viên'

  return (
    <main className="ws-page font-sans space-y-6">
      {/* Page Heading & Time Period Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tổng quan quản trị hệ thống
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Chào {displayName}, theo dõi quy mô nhân sự và tình trạng phân quyền hệ thống.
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

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold shadow-xs transition"
          >
            <span>＋ Tạo tài khoản</span>
          </button>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-xs hover:bg-slate-50 dark:hover:bg-[#1B212D] transition"
          >
            <span>Quản lý người dùng</span>
            <span>↗</span>
          </Link>
        </div>
      </div>

      {/* 4 Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Tổng số tài khoản */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-emerald-500/15 p-2 text-emerald-600 dark:text-emerald-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Toàn hệ thống
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : totalCount}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Tổng số tài khoản
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {period === 'all'
                ? `${activeUsers.length} hoạt động · ${inactiveUsers.length} bị khóa`
                : `+${usersInPeriod.length} tạo mới trong kỳ lọc`}
            </p>
          </div>
        </div>

        {/* Metric 2: Tài khoản đang hoạt động */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-sky-500/15 p-2 text-sky-600 dark:text-sky-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-sky-500/10 dark:bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-400 uppercase tracking-wider">
              {activeRate}% Tỷ lệ
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : activeUsers.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Đang hoạt động
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Sẵn sàng đăng nhập và thao tác
            </p>
          </div>
        </div>

        {/* Metric 3: Bị khóa / Vô hiệu hóa */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-rose-500/15 p-2 text-rose-600 dark:text-rose-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                inactiveUsers.length > 0
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                  : 'bg-slate-500/10 text-slate-500 dark:text-slate-400'
              }`}
            >
              {inactiveUsers.length > 0 ? 'Cần chú ý' : 'Bình thường'}
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : inactiveUsers.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Bị khóa / Vô hiệu hóa
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {inactiveUsers.length > 0
                ? 'Tài khoản bị tạm dừng quyền truy cập'
                : 'Không có tài khoản bị khóa'}
            </p>
          </div>
        </div>

        {/* Metric 4: Quản trị viên & Phân quyền */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="inline-flex items-center rounded-lg bg-purple-500/15 p-2 text-purple-600 dark:text-purple-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </span>
            <span className="inline-flex items-center rounded-full bg-purple-500/10 dark:bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:text-purple-400 uppercase tracking-wider">
              RBAC
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isLoading ? '...' : adminUsers.length}
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
              Quản trị viên (Admin)
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Nắm toàn quyền cấu hình & tài khoản
            </p>
          </div>
        </div>
      </div>

      {/* Middle Section: Role Distribution Donut Chart */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#1E2638]">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Cơ cấu phân bổ vai trò
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Phân bổ tài khoản theo quyền hạn vận hành tuyển dụng
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Tổng {totalCount} tài khoản
          </span>
        </div>

        {/* Pie / Donut Chart */}
        <div className="mt-6 flex flex-col items-center">
          {/* SVG Donut */}
          <div className="relative flex items-center justify-center py-2">
            <svg
              width="190"
              height="190"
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
                strokeWidth="24"
              />

              {/* Slices */}
              {pieSlices.map((slice) => {
                if (slice.count === 0) return null
                const isHovered = hoveredRole === slice.key
                return (
                  <circle
                    key={slice.key}
                    cx="90"
                    cy="90"
                    r="54"
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={isHovered ? 28 : 24}
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    transform="rotate(-90 90 90)"
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredRole(slice.key)}
                    onMouseLeave={() => setHoveredRole(null)}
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
                      {hoveredSlice.count} người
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
                      {totalCount}
                    </text>
                    <text
                      x="90"
                      y="102"
                      textAnchor="middle"
                      className="text-[10px] font-semibold tracking-wider fill-slate-400 dark:fill-slate-500 uppercase font-sans"
                    >
                      Tài khoản
                    </text>
                  </>
                )}
              </g>
            </svg>
          </div>

          {/* Legend with colored dots, role names and percentages */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 mt-4 pt-4 border-t border-slate-100 dark:border-[#1E2638] w-full text-xs">
            {pieSlices.map((slice) => {
              const isHovered = hoveredRole === slice.key
              return (
                <div
                  key={slice.key}
                  onMouseEnter={() => setHoveredRole(slice.key)}
                  onMouseLeave={() => setHoveredRole(null)}
                  className={`flex items-center gap-2 cursor-pointer rounded-lg px-2.5 py-1.5 transition ${
                    isHovered
                      ? 'bg-slate-100 dark:bg-[#1E2638] ring-1 ring-slate-300 dark:ring-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0 transition-transform"
                    style={{
                      backgroundColor: slice.color,
                      transform: isHovered ? 'scale(1.3)' : 'scale(1)',
                    }}
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {slice.label}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {slice.percentage}%
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    ({slice.count})
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Modal tạo tài khoản */}
      <CreateUserModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />
    </main>
  )
}
