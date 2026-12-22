// Dashboard tổng quan dành cho Quản trị viên (Admin).
import { useState, useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useUsersList } from '@/presentation/hooks/users/useUsersManagement'
import type { User } from '@/domain/models/Users'
import {
  GradientKpiGrid,
  type GradientKpiItem,
} from '@/presentation/features/dashboard/components/shared/GradientKpiGrid'
import { SvgDonutChart } from '@/presentation/features/dashboard/components/shared/SvgDonutChart'
import '@/presentation/features/process-intelligence/resource-allocation.css'
import '../../dashboard/components/hrm-dashboard.css'

const ROLE_CONFIG: Record<string, { label: string; color: string }> = {
  admin: { label: 'Quản trị viên', color: '#0F766E' },
  hr_manager: { label: 'Trưởng phòng HR', color: '#0D9488' },
  hr: { label: 'Chuyên viên HR', color: '#14B8A6' },
  hiring_manager: { label: 'Quản lý tuyển dụng', color: '#2DD4BF' },
  technical_interviewer: { label: 'Phỏng vấn kỹ thuật', color: '#64748B' },
}

function getUserRoleName(user: User): string {
  const role = user.role as { name?: string } | string | undefined
  return typeof role === 'string' ? role : role?.name || 'hr'
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>(
    'all',
  )

  const { data, isLoading, isFetching, refetch } = useUsersList({
    page: 1,
    page_size: 100,
  })

  const allUsers: User[] = useMemo(() => data?.data || [], [data?.data])
  const totalCount = data?.pagination?.total ?? allUsers.length

  const activeUsers = useMemo(
    () => allUsers.filter((u) => u.is_active),
    [allUsers],
  )
  const inactiveUsers = useMemo(
    () => allUsers.filter((u) => !u.is_active),
    [allUsers],
  )
  const adminUsers = useMemo(
    () => allUsers.filter((u) => getUserRoleName(u) === 'admin'),
    [allUsers],
  )

  const activeRate =
    totalCount > 0 ? Math.round((activeUsers.length / totalCount) * 100) : 0

  const roleBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      admin: 0,
      hr_manager: 0,
      hr: 0,
      hiring_manager: 0,
      technical_interviewer: 0,
    }
    allUsers.forEach((u) => {
      const rName = getUserRoleName(u)
      counts[rName] = (counts[rName] || 0) + 1
    })
    return counts
  }, [allUsers])

  const roleSlices = useMemo(
    () =>
      Object.entries(ROLE_CONFIG).map(([roleKey, cfg]) => ({
        key: roleKey,
        label: cfg.label,
        count: roleBreakdown[roleKey] || 0,
        color: cfg.color,
      })),
    [roleBreakdown],
  )

  const visibleUsers = useMemo(() => {
    const list =
      statusFilter === 'active'
        ? activeUsers
        : statusFilter === 'locked'
          ? inactiveUsers
          : allUsers
    return list.slice(0, 8)
  }, [allUsers, activeUsers, inactiveUsers, statusFilter])

  const goToAdmin = () => {
    void navigate({ to: '/admin' })
  }

  const kpis: GradientKpiItem[] = [
    {
      id: 'all',
      title: 'Tổng số tài khoản',
      value: isLoading ? '—' : totalCount,
      note: `${activeUsers.length} hoạt động · ${inactiveUsers.length} bị khóa`,
      icon: 'users',
      color: 'blue',
      active: statusFilter === 'all',
      onClick: goToAdmin,
    },
    {
      id: 'admin',
      title: 'Quản trị viên',
      value: isLoading ? '—' : adminUsers.length,
      note: 'Tài khoản quản trị',
      icon: 'shield',
      color: 'amber',
      onClick: goToAdmin,
    },
    {
      id: 'active',
      title: 'Đang hoạt động',
      value: isLoading ? '—' : activeUsers.length,
      note: `${activeRate}% tổng tài khoản`,
      icon: 'check',
      color: 'green',
      active: statusFilter === 'active',
      onClick: goToAdmin,
    },
    {
      id: 'locked',
      title: 'Bị khóa / Vô hiệu hóa',
      value: isLoading ? '—' : inactiveUsers.length,
      note: inactiveUsers.length > 0 ? 'Cần chú ý' : 'Bình thường',
      icon: 'lock',
      color: 'rose',
      active: statusFilter === 'locked',
      onClick: goToAdmin,
    },
  ]

  return (
    <main className="ws-page hrmc">
      {/* Slim SaaS Top Header */}
      <header className="hrmc-topbar">
        <div className="hrmc-topbar-left">
          <nav
            className="hrmc-tabs"
            role="tablist"
            aria-label="Lọc trạng thái tài khoản"
          >
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'all'}
              data-active={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className="hrmc-tab"
            >
              Tất cả ({totalCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'active'}
              data-active={statusFilter === 'active'}
              onClick={() => setStatusFilter('active')}
              className="hrmc-tab"
            >
              Hoạt động ({activeUsers.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'locked'}
              data-active={statusFilter === 'locked'}
              onClick={() => setStatusFilter('locked')}
              className="hrmc-tab"
            >
              Bị khóa ({inactiveUsers.length})
            </button>
          </nav>
        </div>
        <div className="hrmc-topbar-right">
          <button
            type="button"
            className="hrmc-button"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={isFetching ? 'hrmc-spin' : ''}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v6h-6" />
            </svg>
            {isFetching ? 'Đang làm mới…' : 'Làm mới'}
          </button>
          <Link to="/admin" className="hrmc-button primary">
            Quản lý tài khoản ↗
          </Link>
        </div>
      </header>

      {/* 4 Gradient KPI Cards (matching HR Manager) */}
      <GradientKpiGrid
        wrapWithOverview
        items={kpis}
        ariaLabel="Chỉ số hiện tại"
      />

      {/* Main 12-Col Grid: Role Donut + User List */}
      <div className="hrmc-grid">
        <section className="hrmc-panel hrmc-four">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Phân bổ vai trò</h2>
            </div>
          </header>

          <SvgDonutChart
            slices={roleSlices}
            total={totalCount}
            defaultCenterLabel="Tài khoản"
            formatHoverLabel={(slice) => `${slice.count} người`}
          />
        </section>

        <section className="hrmc-panel hrmc-eight">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Danh sách tài khoản</h2>
            </div>
            <Link to="/admin" className="hrmc-text-button">
              Mở trang quản trị ↗
            </Link>
          </header>

          {isLoading ? (
            <p className="hrmc-message" role="status">
              Đang tải danh sách tài khoản…
            </p>
          ) : visibleUsers.length === 0 ? (
            <p className="hrmc-message">Không có tài khoản phù hợp.</p>
          ) : (
            <div className="hrmc-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Người dùng</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((u) => {
                    const rKey = getUserRoleName(u)
                    const rLabel = ROLE_CONFIG[rKey]?.label || rKey
                    return (
                      <tr key={u.id}>
                        <td>
                          <div className="hrmc-person">
                            <span>{(u.fullname || u.username || '?').slice(0, 1)}</span>
                            <div style={{ minWidth: 0 }}>
                              <strong>{u.fullname || u.username}</strong>
                              <small>{u.email}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="hrmc-badge neutral">{rLabel}</span>
                        </td>
                        <td>
                          <span
                            className={`hrmc-badge ${u.is_active ? 'good' : 'danger'}`}
                          >
                            {u.is_active ? 'Hoạt động' : 'Bị khóa'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <footer className="hrmc-panel-footer">
            <span>
              Hiển thị {visibleUsers.length}/{totalCount} tài khoản
            </span>
            <Link to="/admin">Xem tất cả tài khoản →</Link>
          </footer>
        </section>
      </div>
    </main>
  )
}
