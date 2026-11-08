import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  useUsersList,
  useToggleUserStatus,
} from '@/presentation/hooks/users/useUsersManagement'
import type { User } from '@/domain/models/Users'
import CreateUserModal from './CreateUserModal'
import EditUserModal from './EditUserModal'

export type TimePeriod = 'week' | 'month' | 'year' | 'all'

const ROLE_CONFIG: Record<
  string,
  { label: string; badgeClass: string; barClass: string; icon: string }
> = {
  admin: {
    label: 'Quản trị viên',
    badgeClass:
      'bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20',
    barClass: 'bg-rose-500',
    icon: '🛡️',
  },
  hr_manager: {
    label: 'Trưởng phòng HR',
    badgeClass:
      'bg-purple-500/10 dark:bg-purple-500/15 text-purple-700 dark:text-purple-400 border border-purple-500/20',
    barClass: 'bg-purple-500',
    icon: '💼',
  },
  hr: {
    label: 'Chuyên viên HR',
    badgeClass:
      'bg-sky-500/10 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/20',
    barClass: 'bg-sky-500',
    icon: '👥',
  },
  hiring_manager: {
    label: 'Quản lý tuyển dụng',
    badgeClass:
      'bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20',
    barClass: 'bg-amber-500',
    icon: '🎯',
  },
  technical_interviewer: {
    label: 'Phỏng vấn kỹ thuật',
    badgeClass:
      'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
    barClass: 'bg-emerald-500',
    icon: '💻',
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
  const [activeTableTab, setActiveTableTab] = useState<
    'all' | 'active' | 'locked' | 'admins'
  >('all')
  const [searchTerm, setSearchTerm] = useState('')

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)

  // Query users
  const { data, isLoading } = useUsersList({
    page: 1,
    page_size: 100,
  })
  const { mutate: toggleStatus, isPending: isToggling } = useToggleUserStatus()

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

  // Filtered users for table
  const tabFilteredUsers = useMemo(() => {
    let list = allUsers
    if (activeTableTab === 'active') {
      list = activeUsers
    } else if (activeTableTab === 'locked') {
      list = inactiveUsers
    } else if (activeTableTab === 'admins') {
      list = adminUsers
    }

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase()
      list = list.filter(
        (u) =>
          u.fullname?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.username?.toLowerCase().includes(q),
      )
    }

    // Sort newest first
    return [...list].sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0
      return timeB - timeA
    })
  }, [activeTableTab, allUsers, activeUsers, inactiveUsers, adminUsers, searchTerm])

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
            Chào {displayName}, theo dõi quy mô nhân sự, tình trạng phân quyền và an toàn hệ thống.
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
        <div
          onClick={() => setActiveTableTab('all')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'all'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-[#142323]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-emerald-500/50 hover:-translate-y-0.5'
          }`}
        >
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
        <div
          onClick={() => setActiveTableTab('active')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'active'
              ? 'border-sky-500 ring-2 ring-sky-500/20 bg-sky-50/40 dark:bg-[#122230]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-sky-500/50 hover:-translate-y-0.5'
          }`}
        >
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
        <div
          onClick={() => setActiveTableTab('locked')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'locked'
              ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/40 dark:bg-[#251A24]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-rose-500/50 hover:-translate-y-0.5'
          }`}
        >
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
        <div
          onClick={() => setActiveTableTab('admins')}
          className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 select-none ${
            activeTableTab === 'admins'
              ? 'border-purple-500 ring-2 ring-purple-500/20 bg-purple-50/40 dark:bg-[#20182A]'
              : 'border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] hover:border-purple-500/50 hover:-translate-y-0.5'
          }`}
        >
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

      {/* Middle Section: Role Distribution + System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Role Breakdown Chart / Progress bars (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1E2638]">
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

          <div className="mt-4 space-y-4">
            {Object.entries(ROLE_CONFIG).map(([roleKey, cfg]) => {
              const count = roleBreakdown[roleKey] || 0
              const percentage =
                totalCount > 0 ? Math.round((count / totalCount) * 100) : 0

              return (
                <div key={roleKey} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span>{cfg.icon}</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cfg.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {count} người
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 w-8 text-right">
                        {percentage}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1E2638]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${cfg.barClass}`}
                      style={{ width: `${Math.max(percentage, count > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 dark:border-[#1E2638] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Mô hình phân quyền RBAC phân tách độc lập giữa Admin, HR và HM.</span>
            <Link
              to="/admin"
              className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
            >
              Phân quyền tài khoản ↗
            </Link>
          </div>
        </div>

        {/* System & Security Pulse (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-100 dark:border-[#1E2638]">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Trạng thái an toàn hệ thống
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Chính sách bảo mật và tiêu chuẩn vận hành
              </p>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="flex items-start gap-3">
                <span className="relative flex h-2.5 w-2.5 mt-1">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Xác thực JWT & Phân quyền RBAC
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Kiểm tra quyền hạn chặt chẽ trên từng endpoint và màn hình.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="relative flex h-2.5 w-2.5 mt-1">
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Bắt buộc đổi mật khẩu khởi tạo
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Người dùng mới phải cập nhật mật khẩu riêng khi đăng nhập lần đầu.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="relative flex h-2.5 w-2.5 mt-1">
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Khóa tài khoản tức thời
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Vô hiệu hóa quyền truy cập ngay lập tức chỉ với 1 click.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Create Callout */}
          <div className="mt-5 rounded-xl bg-slate-50 dark:bg-[#1B212D] border border-slate-200/80 dark:border-[#263143] p-3.5 flex items-center justify-between">
            <div className="pr-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Bổ sung nhân sự mới?
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Tạo nhanh tài khoản và cấp quyền theo vị trí.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition shadow-xs"
            >
              ＋ Thêm
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Section: Actionable User Table */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 dark:border-[#1E2638]">
          {/* Sub-tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `Tất cả (${allUsers.length})` },
              { id: 'active', label: `Đang hoạt động (${activeUsers.length})` },
              { id: 'locked', label: `Bị khóa (${inactiveUsers.length})` },
              { id: 'admins', label: `Quản trị viên (${adminUsers.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTableTab(tab.id as any)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTableTab === tab.id
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Quick Search in Dashboard */}
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên, email..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 shadow-xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* User Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-[#222E42] text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-3">Người dùng</th>
                <th className="py-2.5 px-3">Email & SĐT</th>
                <th className="py-2.5 px-3">Vai trò</th>
                <th className="py-2.5 px-3">Trạng thái</th>
                <th className="py-2.5 px-3">Ngày tạo</th>
                <th className="py-2.5 px-3 text-right">Thao tác nhanh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2638]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Đang tải danh sách tài khoản...
                  </td>
                </tr>
              ) : tabFilteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Không tìm thấy tài khoản phù hợp trong phân mục này.
                  </td>
                </tr>
              ) : (
                tabFilteredUsers.slice(0, 10).map((u) => {
                  const roleCfg = ROLE_CONFIG[u.role] || {
                    label: u.role,
                    badgeClass: 'bg-slate-500/10 text-slate-600 border border-slate-500/20',
                    icon: '👤',
                  }
                  const initials = (u.fullname || u.username || 'U')
                    .trim()
                    .split(' ')
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-[#1E2638]/50 transition"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {u.fullname || u.username}
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-slate-500">
                              @{u.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-3">
                        <div className="text-slate-800 dark:text-slate-200">
                          {u.email}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          {u.phone_number || '—'}
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${roleCfg.badgeClass}`}
                        >
                          <span>{roleCfg.icon}</span>
                          <span>{roleCfg.label}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3">
                        {u.is_active ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Bị khóa
                          </span>
                        )}
                      </td>

                      {/* Created date */}
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                        {u.created_at
                          ? new Date(u.created_at).toLocaleDateString('vi-VN')
                          : '—'}
                      </td>

                      {/* Quick Actions */}
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() =>
                              toggleStatus({ id: u.id, is_active: !u.is_active })
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                              u.is_active
                                ? 'border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20'
                                : 'border-emerald-200 dark:border-emerald-900/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/20'
                            }`}
                            title={u.is_active ? 'Khóa tài khoản này' : 'Mở khóa tài khoản'}
                          >
                            {u.is_active ? 'Khóa' : 'Mở khóa'}
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingUser(u)}
                            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold border border-slate-200 dark:border-[#222E42] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1B212D] transition"
                          >
                            Sửa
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

        {/* Footer Link to full management */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1E2638] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Đang hiển thị {Math.min(tabFilteredUsers.length, 10)} trên tổng số{' '}
            {totalCount} tài khoản hệ thống.
          </span>
          <Link
            to="/admin"
            className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <span>Mở trang Quản lý tài khoản chi tiết</span>
            <span>↗</span>
          </Link>
        </div>
      </div>

      {/* Modals */}
      <CreateUserModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />

      <EditUserModal
        user={editingUser}
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
      />
    </main>
  )
}
