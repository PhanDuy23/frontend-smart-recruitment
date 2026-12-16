import { useState, useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { queryKeys } from '@/shared/queryKeys'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'
import {
  getCountdownBadge,
  getSlaRemainingDays,
  isInTimePeriod,
  type TimePeriod,
} from './shared/dashboardMetrics'
import { KpiCard } from './shared/KpiCard'
import { SvgDonutChart } from './shared/SvgDonutChart'
import { GmailSyncBar } from '../../recruitment-sessions/components/GmailSyncBar'
import './hrm-dashboard.css'

export type { TimePeriod }

export default function HrDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [activeTableTab, setActiveTableTab] = useState<
    'assigned' | 'pending_cvs' | 'expiring' | 'completed'
  >('assigned')

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.hrDashboard(),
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
        label: 'Đúng hạn',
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
        label: 'Hạn < 5 ngày',
        count: warningCount,
        color: '#D97706',
      },
      {
        key: 'overdue',
        label: 'Quá hạn',
        count: overdueCount,
        color: '#DC2626',
      },
    ]
  }, [filteredSessions, now])

  const totalSessionsCount = filteredSessions.length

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
        void navigate(
          targetId
            ? {
                to: '/recruitment-sessions/$sessionId',
                params: { sessionId: targetId },
              }
            : { to: '/recruitment-sessions' },
        )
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
      title: 'Phiên sắp hết hạn',
      value: isLoading ? '—' : expiringSoonSessions.length,
      note: 'Hạn < 5 ngày',
      icon: 'clock' as const,
      semantic: expiringSoonSessions.length > 0 ? 'danger' : 'neutral',
      onClick: () => {
        const targetId = expiringSoonSessions[0]?.id
        void navigate(
          targetId
            ? {
                to: '/recruitment-sessions/$sessionId',
                params: { sessionId: targetId },
              }
            : { to: '/recruitment-sessions' },
        )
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

      <GmailSyncBar canReconnect={false} />

      {/* 4 Crisp White KPI Cards */}
      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <KpiCard
            key={k.id}
            title={k.title}
            value={k.value}
            note={k.note}
            icon={k.icon}
            semantic={k.semantic}
            active={activeTableTab === k.id}
            onClick={k.onClick}
          />
        ))}
      </section>

      {/* Middle Section: Donut Chart & Priority Positions */}
      <div className="hrmc-grid">
        <section className="hrmc-panel hrmc-four">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Tình trạng hạn</h2>
            </div>
          </header>

          <SvgDonutChart
            slices={sessionStatusBreakdown}
            total={totalSessionsCount}
            defaultCenterLabel="Phiên tuyển dụng"
            formatHoverLabel={(slice) => `${slice.count} phiên`}
          />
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
              Sắp hết hạn ({expiringSoonSessions.length})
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
              emptyMessage="Không có phiên nào sắp hết hạn."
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
          <th>Thời hạn</th>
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
                  to="/recruitment-sessions/$sessionId"
                  params={{ sessionId: s.id }}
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
