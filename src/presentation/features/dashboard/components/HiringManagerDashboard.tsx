import { useState, useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { hmJdApi } from '@/infrastructure/services/hmJdApi'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import type { HmJd } from '@/domain/models/HmJd'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'
import { formatExperienceYears } from '@/shared/experience'
import {
  CreateJdModal,
  HmJdDialog,
} from '@/presentation/features/job-descriptions'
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

const JD_STATUS_MAP: Record<
  string,
  { label: string; variant: 'good' | 'warning' | 'danger' | 'neutral' }
> = {
  COMPLETED: { label: 'Đã hoàn thiện', variant: 'good' },
  APPROVED: { label: 'Đã duyệt', variant: 'good' },
  PENDING_COMPLETION: { label: 'Chờ hoàn thiện', variant: 'warning' },
  PENDING_HR: { label: 'Chờ HR xử lý', variant: 'warning' },
  PENDING: { label: 'Chờ duyệt', variant: 'warning' },
  DRAFT: { label: 'Bản nháp', variant: 'neutral' },
  REJECTED: { label: 'Đã từ chối', variant: 'danger' },
  REQUESTED_CHANGES: { label: 'Cần chỉnh sửa', variant: 'danger' },
}

function KpiGlyph({
  kind,
}: {
  kind: 'briefcase' | 'check' | 'file' | 'clock'
}) {
  const paths = {
    briefcase: 'M8 7V4h8v3M3 7h18v13H3zM3 12c6 3 12 3 18 0M11 12h2',
    check: 'M5 13l4 4L19 7',
    file: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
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

export default function HiringManagerDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<TimePeriod>('month')
  const [activeTableTab, setActiveTableTab] = useState<
    'active' | 'jds' | 'completed'
  >('active')
  const [isCreateJdOpen, setIsCreateJdOpen] = useState(false)
  const [selectedJdId, setSelectedJdId] = useState<string | null>(null)
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null)

  const sessionsQuery = useQuery({
    queryKey: ['hm-dashboard-sessions'],
    queryFn: ({ signal }) =>
      recruitmentSessionRepository.list({ page_size: 100 }, signal),
    staleTime: 60000,
  })

  const jdsQuery = useQuery({
    queryKey: ['hm-dashboard-jds'],
    queryFn: () => hmJdApi.list({ page: 1, page_size: 100, search: '' }),
    staleTime: 60000,
  })

  const isLoading = sessionsQuery.isLoading || jdsQuery.isLoading
  const isRefreshing = sessionsQuery.isFetching || jdsQuery.isFetching
  const now = useMemo(() => new Date(), [])

  const mySessions = useMemo(() => {
    const items = sessionsQuery.data?.items || []
    if (!user) return items
    const matched = items.filter(
      (s) =>
        s.hiring_manager_id === user.id ||
        (user.fullname && s.hiring_manager_name === user.fullname),
    )
    return matched.length > 0 ? matched : items
  }, [sessionsQuery.data?.items, user])

  const filteredSessions = useMemo(() => {
    if (period === 'all') return mySessions
    return mySessions.filter(
      (s) =>
        isInTimePeriod(s.created_at, period, now) ||
        isInTimePeriod(s.sla_due_at, period, now) ||
        isInTimePeriod(s.application_deadline, period, now) ||
        isInTimePeriod(s.updated_at, period, now),
    )
  }, [mySessions, period, now])

  const activeSessions = useMemo(() => {
    return filteredSessions.filter((s) => s.status === 'OPEN')
  }, [filteredSessions])

  const completedSessions = useMemo(() => {
    return filteredSessions.filter(
      (s) =>
        s.status === 'CLOSED' ||
        (s.headcount > 0 && s.hired_count >= s.headcount),
    )
  }, [filteredSessions])

  const filteredJds = useMemo(() => {
    const items = jdsQuery.data?.items || []
    if (period === 'all') return items
    return items.filter(
      (j) =>
        isInTimePeriod(j.created_at, period, now) ||
        isInTimePeriod(j.updated_at, period, now),
    )
  }, [jdsQuery.data?.items, period, now])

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
        color: '#0D9488',
      },
      {
        key: 'pending_hr',
        label: 'Chờ HR bổ sung',
        count: pendingHr,
        color: '#D97706',
      },
      {
        key: 'draft',
        label: 'Bản nháp',
        count: draft,
        color: '#CBD5E1',
      },
      {
        key: 'rejected',
        label: 'Cần chỉnh sửa',
        count: rejected,
        color: '#DC2626',
      },
    ]
  }, [filteredJds])

  const totalJdsCount = filteredJds.length

  const donutSlices = useMemo(() => {
    const radius = 74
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

  const kpis = [
    {
      id: 'active' as const,
      title: 'Vị trí đang mở tuyển',
      value: isLoading ? '—' : activeSessions.length,
      note: `${totalOpenHeadcount} chỉ tiêu`,
      icon: 'briefcase' as const,
      semantic: 'brand',
      onClick: () => {
        void navigate({ to: '/recruitment-sessions' })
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
      id: 'cv' as const,
      title: 'Hồ sơ tiếp nhận',
      value: isLoading ? '—' : totalCv,
      note: `${totalPendingCv} hồ sơ chờ kiểm tra`,
      icon: 'clock' as const,
      semantic: totalPendingCv > 0 ? 'warning' : 'neutral',
      onClick: () => {
        const targetId = (
          activeSessions.find((s) => (s.pending_cv_count || 0) > 0) ||
          activeSessions[0]
        )?.id
        void navigate({
          to: '/recruitment-sessions',
          search: targetId ? { session_id: targetId } : {},
        })
      },
    },
    {
      id: 'jds' as const,
      title: 'Yêu cầu JD của tôi',
      value: isLoading ? '—' : totalJdsCount,
      note: 'Yêu cầu tuyển dụng',
      icon: 'file' as const,
      semantic: 'neutral',
      onClick: () => {
        void navigate({ to: '/job-descriptions' })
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
            onClick={() => {
              void sessionsQuery.refetch()
              void jdsQuery.refetch()
            }}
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
          <button
            type="button"
            onClick={() => setIsCreateJdOpen(true)}
            className="hrmc-button primary"
          >
            ＋ Tạo yêu cầu tuyển dụng
          </button>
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

      {/* Middle Section: Donut Chart & Hiring Progress */}
      <div className="hrmc-grid">
        <section className="hrmc-panel hrmc-four">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Cơ cấu trạng thái JD</h2>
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
                {hoveredSlice ? `${hoveredSlice.percentage}%` : totalJdsCount}
              </strong>
              <span>
                {hoveredSlice ? `${hoveredSlice.count} JD` : 'Yêu cầu JD'}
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
              <h2>Tiến độ tuyển dụng theo vị trí</h2>
            </div>
            <Link to="/recruitment-sessions" className="hrmc-text-button">
              Xem tất cả ↗
            </Link>
          </header>

          {activeSessions.length === 0 ? (
            <p className="hrmc-message">Chưa có vị trí đang mở.</p>
          ) : (
            <div className="hrmc-item-list">
              {activeSessions.slice(0, 4).map((s) => {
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
                          HR: {s.assigned_hr_name || 'Chưa gán'} ·{' '}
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
                          Chỉ tiêu: {hired}/{headcount} người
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
            <span>{activeSessions.length} vị trí đang mở</span>
            <Link to="/recruitment-sessions">Xem tất cả phiên →</Link>
          </footer>
        </section>
      </div>

      {/* Detail Table Panel */}
      <section className="hrmc-panel hrmc-twelve">
        <header className="hrmc-panel-head">
          <nav
            className="hrmc-tabs"
            role="tablist"
            aria-label="Danh mục Hiring Manager"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'active'}
              data-active={activeTableTab === 'active'}
              onClick={() => setActiveTableTab('active')}
              className="hrmc-tab"
            >
              Vị trí đang mở ({activeSessions.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'jds'}
              data-active={activeTableTab === 'jds'}
              onClick={() => setActiveTableTab('jds')}
              className="hrmc-tab"
            >
              Yêu cầu JD của tôi ({filteredJds.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTableTab === 'completed'}
              data-active={activeTableTab === 'completed'}
              onClick={() => setActiveTableTab('completed')}
              className="hrmc-tab"
            >
              Vị trí đã hoàn thành ({completedSessions.length})
            </button>
          </nav>
        </header>

        <div className="hrmc-table-scroll">
          {activeTableTab === 'active' && (
            <ActiveSessionsTable
              sessions={activeSessions}
              now={now}
              emptyMessage="Không có vị trí đang mở."
            />
          )}

          {activeTableTab === 'jds' && (
            <HmJdsTable
              jds={filteredJds}
              emptyMessage="Chưa có yêu cầu JD."
              onSelectJd={(id) => setSelectedJdId(id)}
            />
          )}

          {activeTableTab === 'completed' && (
            <ActiveSessionsTable
              sessions={completedSessions}
              now={now}
              emptyMessage="Chưa có vị trí hoàn thành."
            />
          )}
        </div>
      </section>

      {isCreateJdOpen && (
        <CreateJdModal
          isOpen={isCreateJdOpen}
          onClose={() => setIsCreateJdOpen(false)}
          onSuccess={() => {
            void jdsQuery.refetch()
          }}
        />
      )}

      {selectedJdId && (
        <HmJdDialog
          id={selectedJdId}
          onClose={() => setSelectedJdId(null)}
          onSaved={() => {
            void jdsQuery.refetch()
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
    return <p className="hrmc-message">{emptyMessage}</p>
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Vị trí tuyển dụng</th>
          <th>Cấp bậc</th>
          <th>HR phụ trách</th>
          <th>Chỉ tiêu / Tiến độ</th>
          <th>Hồ sơ ứng viên</th>
          <th>Hạn SLA</th>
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
                <small>#{(s.intake_code || s.id).slice(-6)}</small>
              </td>

              <td>{s.jd_level || 'Chưa phân cấp'}</td>

              <td>{s.assigned_hr_name || 'Chưa gán HR'}</td>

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
    return <p className="hrmc-message">{emptyMessage}</p>
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Vị trí yêu cầu</th>
          <th>Cấp bậc</th>
          <th>Kinh nghiệm</th>
          <th>Trạng thái</th>
          <th>Cập nhật</th>
          <th>
            <span className="sr-only">Thao tác</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {jds.map((jd) => {
          const statusCfg = JD_STATUS_MAP[jd.status] || {
            label: jd.status,
            variant: 'neutral' as const,
          }

          return (
            <tr
              key={jd.id}
              className="hrmc-row-clickable"
              onClick={() => onSelectJd(jd.id)}
            >
              <td>
                <strong>{jd.role}</strong>
                <small>#{jd.id.slice(-6)}</small>
              </td>

              <td>{jd.level || 'Chưa có cấp bậc'}</td>

              <td>
                {jd.min_experience_months == null
                  ? 'Không bắt buộc'
                  : jd.min_experience_months === 0
                    ? 'Fresher / Mới tốt nghiệp'
                    : formatExperienceYears(jd.min_experience_months)}
              </td>

              <td>
                <span className={`hrmc-badge ${statusCfg.variant}`}>
                  {statusCfg.label}
                </span>
              </td>

              <td>{formatDate(jd.updated_at || jd.created_at)}</td>

              <td onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => onSelectJd(jd.id)}
                  className="hrmc-text-button"
                >
                  Chi tiết ↗
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
