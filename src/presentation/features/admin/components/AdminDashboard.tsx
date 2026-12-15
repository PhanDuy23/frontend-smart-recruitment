import { useState, useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useUsersList } from '@/presentation/hooks/users/useUsersManagement'
import type { User } from '@/domain/models/Users'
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

function KpiGlyph({
  kind,
}: {
  kind: 'users' | 'check' | 'lock' | 'shield'
}) {
  const paths = {
    users:
      'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    check: 'M5 13l4 4L19 7',
    lock: 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  }
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  )
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [hoveredRole, setHoveredRole] = useState<string | null>(null)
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
      }
    })

    const radius = 54
    const circumference = 2 * Math.PI * radius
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
      }
    })
  }, [roleBreakdown, totalCount])

  const hoveredSlice = useMemo(() => {
    if (!hoveredRole) return null
    return pieSlices.find((s) => s.key === hoveredRole) || null
  }, [hoveredRole, pieSlices])

  const visibleUsers = useMemo(() => {
    const list =
      statusFilter === 'active'
        ? activeUsers
        : statusFilter === 'locked'
          ? inactiveUsers
          : allUsers
    return list.slice(0, 8)
  }, [allUsers, activeUsers, inactiveUsers, statusFilter])

  const kpis = [
    {
      id: 'all' as const,
      title: 'Tổng số tài khoản',
      value: isLoading ? '—' : totalCount,
      note: `${activeUsers.length} hoạt động · ${inactiveUsers.length} bị khóa`,
      icon: 'users' as const,
      semantic: 'brand',
    },
    {
      id: 'active' as const,
      title: 'Đang hoạt động',
      value: isLoading ? '—' : activeUsers.length,
      note: `${activeRate}% tổng tài khoản`,
      icon: 'check' as const,
      semantic: 'deep-teal',
    },
    {
      id: 'locked' as const,
      title: 'Bị khóa / Vô hiệu hóa',
      value: isLoading ? '—' : inactiveUsers.length,
      note: inactiveUsers.length > 0 ? 'Cần chú ý' : 'Bình thường',
      icon: 'lock' as const,
      semantic: inactiveUsers.length > 0 ? 'danger' : 'neutral',
    },
    {
      id: 'admin' as const,
      title: 'Quản trị viên',
      value: isLoading ? '—' : adminUsers.length,
      note: 'Tài khoản quản trị',
      icon: 'shield' as const,
      semantic: 'neutral',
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

      {/* 4 Crisp White KPI Cards */}
      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => {
              void navigate({ to: '/admin' })
            }}
            data-active={statusFilter === k.id}
            className={`hrmc-kpi ${k.semantic}`}
          >
            <span className={`hrmc-icon ${k.semantic}`}>
              <KpiGlyph kind={k.icon} />
            </span>
            <span className="hrmc-kpi-label">{k.title}</span>
            <strong>{k.value}</strong>
            <span className="hrmc-kpi-note">{k.note}</span>
            <span className="hrmc-kpi-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </section>

      {/* Main 12-Col Grid: Role Donut + User List */}
      <div className="hrmc-grid">
        <section className="hrmc-panel hrmc-four">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Phân bổ vai trò</h2>
            </div>
          </header>

          <div className="hrmc-donut-svg-wrap">
            <svg
              width="180"
              height="180"
              viewBox="0 0 180 180"
              style={{ overflow: 'visible' }}
            >
              <circle
                cx="90"
                cy="90"
                r="54"
                fill="transparent"
                stroke="var(--hrmc-border)"
                strokeWidth="20"
              />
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
                    strokeWidth={isHovered ? 24 : 20}
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    transform="rotate(-90 90 90)"
                    style={{ cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={() => setHoveredRole(slice.key)}
                    onMouseLeave={() => setHoveredRole(null)}
                  />
                )
              })}
            </svg>
            <div className="hrmc-donut-center">
              <strong>
                {hoveredSlice ? `${hoveredSlice.percentage}%` : totalCount}
              </strong>
              <span>
                {hoveredSlice ? `${hoveredSlice.count} người` : 'Tài khoản'}
              </span>
            </div>
          </div>

          <ul className="hrmc-legend">
            {pieSlices.map((slice) => (
              <li
                key={slice.key}
                onMouseEnter={() => setHoveredRole(slice.key)}
                onMouseLeave={() => setHoveredRole(null)}
                style={{ cursor: 'pointer' }}
              >
                <span>
                  <i style={{ background: slice.color }} />
                  {slice.label}
                </span>
                <strong>{slice.count}</strong>
                <small>{slice.percentage}%</small>
              </li>
            ))}
          </ul>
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
