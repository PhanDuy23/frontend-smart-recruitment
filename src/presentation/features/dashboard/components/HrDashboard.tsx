import { useState, useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'
import './hrm-dashboard.css'

export type TimePeriod = 'week' | 'month' | 'year' | 'all'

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

function getCountdownBadge(days: number | null): {
  text: string
  variant: 'good' | 'warning' | 'danger' | 'neutral'
} {
  if (days === null) {
    return { text: 'Chưa đặt SLA', variant: 'neutral' }
  }
  if (days < 0) {
    return { text: `Quá hạn ${Math.abs(days)} ngày`, variant: 'danger' }
  }
  if (days === 0) {
    return { text: 'Hết hạn hôm nay', variant: 'danger' }
  }
  if (days <= 2) {
    return { text: `Còn ${days} ngày (Khẩn)`, variant: 'danger' }
  }
  if (days <= 5) {
    return { text: `Còn ${days} ngày`, variant: 'warning' }
  }
  return { text: `Còn ${days} ngày`, variant: 'good' }
}

function KpiGlyph({
  kind,
}: {
  kind: 'briefcase' | 'file' | 'check' | 'clock'
}) {
  const paths = {
    briefcase: 'M8 7V4h8v3M3 7h18v13H3zM3 12c6 3 12 3 18 0M11 12h2',
    file: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
    check: 'M5 13l4 4L19 7',
    clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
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

export default function HrDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [activeTableTab, setActiveTableTab] = useState<
    'assigned' | 'pending_cvs' | 'expiring' | 'completed'
  >('assigned')
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null)

  const sessionsQuery = useQuery({
    queryKey: ['hr-dashboard-sessions'],
    queryFn: ({ signal }) =>
      recruitmentSessionRepository.list({ page_size: 100 }, signal),
    staleTime: 60000,
  })

  const isLoading = sessionsQuery.isLoading
  const isRefreshing = sessionsQuery.isFetching
  const now = useMemo(() => new Date(), [])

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

  const activeAssignedSessions = useMemo(() => {
    return filteredSessions.filter((s) => s.status === 'OPEN')
  }, [filteredSessions])

  const sessionsWithPendingCv = useMemo(() => {
    return activeAssignedSessions.filter((s) => (s.pending_cv_count || 0) > 0)
  }, [activeAssignedSessions])

  const expiringSoonSessions = useMemo(() => {
    return activeAssignedSessions.filter((s) => {
      const days = getSlaRemainingDays(s, now)
      return days !== null && days <= 5
    })
  }, [activeAssignedSessions, now])

  const completedSessions = useMemo(() => {
    return filteredSessions.filter(
      (s) =>
        s.status === 'CLOSED' ||
        (s.headcount > 0 && s.hired_count >= s.headcount),
    )
  }, [filteredSessions])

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
        key: 'on_track',
        label: 'Đúng hạn SLA',
        count: onTrackCount,
        color: '#0D9488',
      },
      {
        key: 'completed',
        label: 'Đã hoàn thành',
        count: completedCount,
        color: '#14B8A6',
      },
      {
        key: 'warning',
        label: 'SLA < 5 ngày',
        count: warningCount,
        color: '#D97706',
      },
      {
        key: 'overdue',
        label: 'Quá hạn SLA',
        count: overdueCount,
        color: '#DC2626',
      },
    ]
  }, [filteredSessions, now])

  const totalSessionsCount = filteredSessions.length

  const donutSlices = useMemo(() => {
    const radius = 74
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

  const kpis = [
    {
      id: 'assigned' as const,
      title: 'Phiên phụ trách',
      value: isLoading ? '—' : activeAssignedSessions.length,
      note: `${totalOpenHeadcount} chỉ tiêu cần tuyển`,
      icon: 'briefcase' as const,
      semantic: 'brand',
      onClick: () => {
        void navigate({ to: '/recruitment-sessions' })
      },
    },
    {
      id: 'pending_cvs' as const,
      title: 'Hồ sơ chờ duyệt',
      value: isLoading ? '—' : totalPendingCvs,
      note: `Tổng ${totalCvs} ứng viên đã tiếp nhận`,
      icon: 'file' as const,
      semantic: totalPendingCvs > 0 ? 'warning' : 'neutral',
      onClick: () => {
        const targetId =
          sessionsWithPendingCv[0]?.id || activeAssignedSessions[0]?.id
        void navigate({
          to: '/recruitment-sessions',
          search: targetId ? { session_id: targetId } : {},
        })
      },
    },
    {
      id: 'completed' as const,
      title: 'Đã tuyển thành công',
      value: isLoading ? '—' : `${totalHired} / ${totalHeadcount}`,
      note: `Đạt ${fillRate}% chỉ tiêu`,
      icon: 'check' as const,
      semantic: 'deep-teal',
      onClick: () => {
        void navigate({ to: '/offers' })
      },
    },
    {
      id: 'expiring' as const,
      title: 'Phiên sắp chạm SLA',
      value: isLoading ? '—' : expiringSoonSessions.length,
      note: 'SLA < 5 ngày',
      icon: 'clock' as const,
      semantic: expiringSoonSessions.length > 0 ? 'danger' : 'neutral',
      onClick: () => {
        const targetId = expiringSoonSessions[0]?.id
        void navigate({
          to: '/recruitment-sessions',
          search: targetId ? { session_id: targetId } : {},
        })
      },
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
                role="tab"
                aria-selected={period === opt.id}
                data-active={period === opt.id}
                onClick={() => setPeriod(opt.id)}
                className="hrmc-tab"
              >
                {opt.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="hrmc-topbar-right">
          <button
            type="button"
            className="hrmc-button"
            onClick={() => void sessionsQuery.refetch()}
            disabled={isRefreshing}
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
              className={isRefreshing ? 'hrmc-spin' : ''}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v6h-6" />
            </svg>
            {isRefreshing ? 'Đang làm mới…' : 'Làm mới'}
          </button>
          <Link to="/recruitment-sessions" className="hrmc-button primary">
            Quản lý phiên tuyển dụng ↗
          </Link>
        </div>
      </header>

      {/* 4 Crisp White KPI Cards */}
      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={k.onClick}
            data-active={activeTableTab === k.id}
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

      {/* Middle Section: Donut Chart & Priority Positions */}
      <div className="hrmc-grid">
        <section className="hrmc-panel hrmc-four">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Tình trạng SLA</h2>
            </div>
          </header>

          <div className="hrmc-donut-svg-wrap">
            <svg
              width="196"
              height="196"
              viewBox="0 0 196 196"
              style={{ overflow: 'visible' }}
            >
              <circle
                cx="98"
                cy="98"
                r="74"
                fill="transparent"
                stroke="var(--hrmc-border)"
                strokeWidth="18"
              />
              {donutSlices.map((slice) => {
                if (slice.count === 0) return null
                const isHovered = hoveredSliceKey === slice.key
                return (
                  <circle
                    key={slice.key}
                    cx="98"
                    cy="98"
                    r="74"
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={isHovered ? 22 : 18}
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    transform="rotate(-90 98 98)"
                    style={{ cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={() => setHoveredSliceKey(slice.key)}
                    onMouseLeave={() => setHoveredSliceKey(null)}
                  />
                )
              })}
            </svg>
            <div className="hrmc-donut-center">
              <strong>
                {hoveredSlice ? `${hoveredSlice.percentage}%` : totalSessionsCount}
              </strong>
              <span>
                {hoveredSlice ? `${hoveredSlice.count} phiên` : 'Phiên tuyển dụng'}
              </span>
            </div>
          </div>

          <ul className="hrmc-legend">
            {donutSlices.map((slice) => (
              <li
                key={slice.key}
                onMouseEnter={() => setHoveredSliceKey(slice.key)}
                onMouseLeave={() => setHoveredSliceKey(null)}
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
              <h2>Vị trí ưu tiên</h2>
            </div>
            <Link to="/recruitment-sessions" className="hrmc-text-button">
              Mở kho phiên ↗
            </Link>
          </header>

          {activeAssignedSessions.length === 0 ? (
            <p className="hrmc-message">Chưa có phiên tuyển dụng nào đang mở.</p>
          ) : (
            <div className="hrmc-item-list">
              {activeAssignedSessions.slice(0, 4).map((s) => {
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
                    className="hrmc-item-card hrmc-item-card-stack"
                  >
                    <div className="hrmc-item-head">
                      <div style={{ minWidth: 0 }}>
                        <h3 className="hrmc-item-title">
                          {s.jd_role || 'Vị trí tuyển dụng'}
                          {s.jd_level ? ` · ${s.jd_level}` : ''}
                        </h3>
                        <p className="hrmc-item-sub">
                          HM: {s.hiring_manager_name || 'Hiring Manager'} ·{' '}
                          {s.pending_cv_count || 0} hồ sơ chờ duyệt
                        </p>
                      </div>
                      <span className={`hrmc-badge ${badge.variant}`}>
                        {badge.text}
                      </span>
                    </div>

                    <div className="hrmc-progress-row">
                      <div className="hrmc-progress-meta">
                        <span>
                          Tiến độ: {hired}/{headcount} người
                        </span>
                        <strong>{pct}%</strong>
                      </div>
                      <div className="hrmc-progress-track">
                        <div
                          className="hrmc-progress-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <footer className="hrmc-panel-footer">
            <span>{activeAssignedSessions.length} phiên đang mở</span>
            <Link to="/recruitment-sessions">Xem tất cả phiên →</Link>
          </footer>
        </section>
      </div>

      {/* Detail Table Panel */}
      <section className="hrmc-panel hrmc-twelve">
        <header className="hrmc-panel-head">
          <nav className="hrmc-tabs" role="tablist" aria-label="Nhóm phiên HR">
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'assigned'}
              data-active={activeTableTab === 'assigned'}
              onClick={() => setActiveTableTab('assigned')}
              className="hrmc-tab"
            >
              Vị trí đang phụ trách ({activeAssignedSessions.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'pending_cvs'}
              data-active={activeTableTab === 'pending_cvs'}
              onClick={() => setActiveTableTab('pending_cvs')}
              className="hrmc-tab"
            >
              Cần duyệt CV ({sessionsWithPendingCv.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'expiring'}
              data-active={activeTableTab === 'expiring'}
              onClick={() => setActiveTableTab('expiring')}
              className="hrmc-tab"
            >
              Sắp hết hạn SLA ({expiringSoonSessions.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'completed'}
              data-active={activeTableTab === 'completed'}
              onClick={() => setActiveTableTab('completed')}
              className="hrmc-tab"
            >
              Đã hoàn thành ({completedSessions.length})
            </button>
          </nav>
        </header>

        <div className="hrmc-table-scroll">
          {activeTableTab === 'assigned' && (
            <HrSessionsTable
              sessions={activeAssignedSessions}
              now={now}
              emptyMessage="Không có phiên nào đang phụ trách."
            />
          )}

          {activeTableTab === 'pending_cvs' && (
            <HrSessionsTable
              sessions={sessionsWithPendingCv}
              now={now}
              emptyMessage="Không có hồ sơ chờ kiểm tra."
            />
          )}

          {activeTableTab === 'expiring' && (
            <HrSessionsTable
              sessions={expiringSoonSessions}
              now={now}
              emptyMessage="Không có phiên nào sắp hết hạn SLA."
            />
          )}

          {activeTableTab === 'completed' && (
            <HrSessionsTable
              sessions={completedSessions}
              now={now}
              emptyMessage="Chưa có phiên nào hoàn tất chỉ tiêu."
            />
          )}
        </div>
      </section>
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
    return <p className="hrmc-message">{emptyMessage}</p>
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Vị trí &amp; Cấp bậc</th>
          <th>Kỹ năng</th>
          <th>Hiring Manager</th>
          <th>Tiến độ tuyển dụng</th>
          <th>Hồ sơ ứng viên</th>
          <th>Thời hạn SLA</th>
          <th>
            <span className="sr-only">Thao tác</span>
          </th>
        </tr>
      </thead>
      <tbody>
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
            <tr key={s.id}>
              <td>
                <strong>{s.jd_role || 'Vị trí tuyển dụng'}</strong>
                <small>
                  {s.jd_level ? `${s.jd_level} · ` : ''}#
                  {(s.intake_code || s.id).slice(-6)}
                </small>
              </td>

              <td>
                <div className="hrmc-badge-stack">
                  {(s.jd_skills || []).slice(0, 3).map((sk) => (
                    <span key={sk} className="hrmc-badge neutral">
                      {sk}
                    </span>
                  ))}
                  {(s.jd_skills || []).length > 3 && (
                    <span className="hrmc-badge neutral">
                      +{(s.jd_skills || []).length - 3}
                    </span>
                  )}
                  {(!s.jd_skills || s.jd_skills.length === 0) && '—'}
                </div>
              </td>

              <td>{s.hiring_manager_name || 'Chưa chỉ định'}</td>

              <td style={{ minWidth: 140 }}>
                <div className="hrmc-progress-row">
                  <div className="hrmc-progress-meta">
                    <span>
                      {hired}/{headcount} người
                    </span>
                    <strong>{progressPercent}%</strong>
                  </div>
                  <div className="hrmc-progress-track">
                    <div
                      className="hrmc-progress-fill"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </td>

              <td>
                <strong>{s.total_cv_count || 0} hồ sơ</strong>
                {s.pending_cv_count > 0 && (
                  <small>{s.pending_cv_count} chờ duyệt</small>
                )}
              </td>

              <td>
                <span className={`hrmc-badge ${badge.variant}`}>
                  {badge.text}
                </span>
                <small>
                  {formatDate(s.sla_due_at || s.application_deadline)}
                </small>
              </td>

              <td>
                <Link
                  to="/recruitment-sessions"
                  search={{ session_id: s.id }}
                  aria-label={`Mở phiên ${s.jd_role || ''}`}
                >
                  ↗
                </Link>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
