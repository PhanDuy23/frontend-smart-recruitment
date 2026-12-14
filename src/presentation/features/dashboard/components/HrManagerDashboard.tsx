import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import HttpClient from '@/infrastructure/http/HttpClient'
import HandoffPanel from '../../process-intelligence/HandoffPanel'
import InvestigationPanel from '../../process-intelligence/InvestigationPanel'
import { OperationsDrawer } from '../../process-intelligence/OperationsDrawer'
import { Bars } from '../../process-intelligence/OperationsCharts'
import {
  deriveOperationsMetrics,
  formatOperationsDate,
  reasons,
  signalLabel,
  stages,
  stepNames,
  totalQueue,
  type Alert,
  type Coverage,
  type SignalSession,
  type Snapshot,
  type Staff,
} from '../../process-intelligence/operationsModel'
import '../../process-intelligence/process.css'
import '../../process-intelligence/operations.css'
import '../../process-intelligence/operations-design.css'
import './hrm-dashboard.css'

const ProcessExplorer = lazy(
  () => import('../../process-intelligence/ProcessExplorer'),
)

const BRAND_GREEN = '#0D9488'
const BRAND_STAGE_PALETTE = [
  '#0F766E',
  '#0D9488',
  '#14B8A6',
  '#2DD4BF',
  '#5EEAD4',
  '#CBD5E1',
]

function formatSessionCode(
  intakeCode?: string | null,
  sessionId?: string,
): { short: string; full: string } {
  const full = (intakeCode || sessionId || '').trim()
  if (!full) return { short: '—', full: '' }
  const isLongTechnical =
    full.length > 10 || /^[a-z]{1,4}-[0-9a-f]{8,}$/i.test(full)
  const short = isLongTechnical ? `#${full.slice(-6)}` : `#${full}`
  return { short, full }
}

function Glyph({ kind }: { kind: 'briefcase' | 'file' | 'clock' | 'check' | 'refresh' }) {
  const paths = {
    briefcase: 'M8 7V4h8v3M3 7h18v13H3zM3 12c6 3 12 3 18 0M11 12h2',
    file: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
    clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    check: 'm7 12 3 3 7-7M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    refresh:
      'M21 12a9 9 0 1 1-2.64-6.36M21 4v6h-6',
  }
  return (
    <svg
      width={kind === 'refresh' ? 14 : 18}
      height={kind === 'refresh' ? 14 : 18}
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

function Panel({
  title,
  subtitle,
  subtitleTitle,
  children,
  extra,
  className = '',
  id,
}: {
  title: string
  subtitle?: string
  subtitleTitle?: string
  children: ReactNode
  extra?: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={`hrmc-panel ${className}`}>
      <header className="hrmc-panel-head">
        <div className="hrmc-panel-title-wrap">
          <h2>{title}</h2>
          {subtitle && (
            <p title={subtitleTitle} className="hrmc-panel-code">
              {subtitle}
            </p>
          )}
        </div>
        {extra}
      </header>
      {children}
    </section>
  )
}

function Message({ text }: { text: string }) {
  return <p className="hrmc-message">{text}</p>
}

function StageGrid({
  item,
  highlighted = [],
}: {
  item: Coverage
  highlighted?: string[]
}) {
  const keys = Object.keys(stages) as (keyof typeof stages)[]
  return (
    <>
      <dl className="hrmc-stage-grid">
        {keys.map((k) => {
          const isBottleneck = highlighted.includes(k)
          return (
            <div
              key={k}
              className="hrmc-stage-chip"
              data-bottleneck={isBottleneck}
            >
              <dt>{stages[k]}</dt>
              <dd>{item.queues[k]}</dd>
            </div>
          )
        })}
      </dl>
      {(item.unknown > 0 || item.unmatched > 0) && (
        <p className="hrmc-error">
          Dữ liệu chưa đầy đủ · {item.unknown} CV chưa xác định công đoạn ·{' '}
          {item.unmatched} mã CV nhập chưa khớp hồ sơ trong phiên.
        </p>
      )}
    </>
  )
}

function SessionBadges({
  session,
  signal,
}: {
  session: Alert
  signal?: SignalSession
}) {
  const hasBottleneck = signal?.stage_signals.some((r) => r.bottleneck)
  const hasAnomaly = signal?.comparison.anomaly && (signal.comparison.z ?? 0) > 0
  const hasAny = session.deadline || hasBottleneck || hasAnomaly || session.needs_hr

  if (!hasAny) {
    return <span className="hrmc-badge good">Ổn định</span>
  }

  return (
    <div className="hrmc-badge-stack">
      {session.deadline && (
        <span
          className={`hrmc-badge ${session.deadline === 'overdue' ? 'danger' : 'warning'}`}
        >
          {reasons[session.deadline]}
        </span>
      )}
      {hasBottleneck && (
        <span className="hrmc-badge danger">Điểm nghẽn</span>
      )}
      {hasAnomaly && (
        <span className="hrmc-badge warning">Tiếp nhận chậm</span>
      )}
      {session.needs_hr && (
        <span className="hrmc-badge neutral">Cần phân công HR</span>
      )}
    </div>
  )
}

function SessionInspector({
  session,
  signal,
  signalsLoaded,
  onInvestigate,
  onHandoff,
  onCompareStaff,
  onOpenExplorer,
}: {
  session: Alert
  signal?: SignalSession
  signalsLoaded: boolean
  onInvestigate: () => void
  onHandoff: () => void
  onCompareStaff: () => void
  onOpenExplorer: (id: string) => void
}) {
  const highlighted =
    signal?.stage_signals.filter((r) => r.bottleneck).map((r) => r.stage) ?? []

  return (
    <>
      <div className="hrmc-meta-strip">
        <span>
          HR phụ trách: <strong>{session.hr_name || 'Chưa có HR hợp lệ'}</strong>
        </span>
        <span>
          Chỉ tiêu:{' '}
          <strong>
            {session.accepted}/{session.headcount}
          </strong>{' '}
          (còn thiếu {session.missing})
        </span>
        <span>
          Hạn tuyển: <strong>{formatOperationsDate(session.sla_due_at)}</strong>
        </span>
        <span>
          Hạn nhận CV:{' '}
          <strong>{formatOperationsDate(session.application_deadline)}</strong>
        </span>
      </div>

      <div className="hrmc-progress-wrap">
        <progress
          aria-label="Tiến độ tuyển"
          max={Math.max(1, session.headcount)}
          value={Math.min(session.accepted, session.headcount)}
        />
      </div>

      <StageGrid item={session} highlighted={highlighted} />

      {signalsLoaded && !signal?.get_coverage.live_ordered && (
        <p className="hrmc-error">
          Chưa đủ lịch sử để đo thời gian chờ.
        </p>
      )}

      {signal?.stage_signals.map((r) => (
        <div key={r.stage} style={{ marginTop: 12 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            <span>
              {stepNames[r.stage] ?? r.stage} · Thời gian chờ (giờ)
            </span>
          </div>
          <Bars
            rows={[
              [
                'Trung vị hiện tại',
                r.age.median,
                r.bottleneck ? '#dc2626' : BRAND_GREEN,
              ],
              ['P90 lịch sử', r.completed?.p90 ?? null, '#94a3b8'],
            ]}
          />
        </div>
      ))}

      {signal && (
        <div className="hrmc-evidence">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <h3>Bằng chứng từ nhật ký</h3>
            <button
              type="button"
              className="hrmc-text-button"
              onClick={() => onOpenExplorer(session.id)}
            >
              Xem sơ đồ chuyển bước ↗
            </button>
          </div>
          <p>
            Độ phủ nhật ký: {signal.get_coverage.live_ordered}/
            {signal.get_coverage.total} hồ sơ
          </p>
          {signal.stage_signals.length === 0 && (
            <p>Chưa có hàng chờ đủ mốc đo.</p>
          )}
          {signal.stage_signals.map((r) => (
            <p key={r.stage}>
              <strong>
                {stepNames[r.stage] ?? r.stage} · {signalLabel(r)}
              </strong>{' '}
              — {r.age.n} hồ sơ đang chờ, trung vị {r.age.median.toFixed(1)} giờ,
              P90 {r.age.p90.toFixed(1)} giờ.
              {r.completed
                ? ` P90 của ${r.completed.n} lượt đã qua bước: ${r.completed.p90.toFixed(1)} giờ.`
                : ''}
              {r.bottleneck === null ? ' Chưa đủ mẫu so sánh.' : ''}
            </p>
          ))}
          {signal.comparison.difference_hours != null && (
            <p>
              Chênh lệch trung vị tiếp nhận với nhóm cùng JD:{' '}
              <strong>
                {signal.comparison.difference_hours.toFixed(1)} giờ
              </strong>
              .
            </p>
          )}
        </div>
      )}

      <div className="hrmc-actions">
        <button
          type="button"
          className="hrmc-button primary"
          onClick={onInvestigate}
        >
          Điều tra bằng AI
        </button>
        <button type="button" className="hrmc-button" onClick={onHandoff}>
          Xem phương án bàn giao
        </button>
        <button type="button" className="hrmc-button" onClick={onCompareStaff}>
          So sánh khối lượng HR
        </button>
      </div>
    </>
  )
}

function StaffRows({
  hr,
  expanded,
  toggle,
}: {
  hr: Staff
  expanded: boolean
  toggle: () => void
}) {
  return (
    <>
      <tr>
        <td>
          <button
            type="button"
            className="hrmc-person"
            aria-expanded={expanded}
            onClick={toggle}
            style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit' }}
          >
            <span>{hr.fullname.slice(0, 1)}</span>
            <strong style={{ maxWidth: 220 }}>{hr.fullname}</strong>
            <small style={{ margin: '0 0 0 4px' }}>{expanded ? '−' : '+'}</small>
          </button>
        </td>
        <td>{hr.sessions}</td>
        <td>
          <strong>{totalQueue(hr.queues)}</strong>
          {(hr.unknown > 0 || hr.unmatched > 0) && <small>Độ phủ một phần</small>}
        </td>
        <td>{hr.near}</td>
        <td>
          {hr.overdue > 0 ? (
            <span className="hrmc-badge danger">{hr.overdue}</span>
          ) : (
            0
          )}
        </td>
        <td>{hr.missing}</td>
        <td>
          <Link
            to="/recruitment-sessions"
            search={{ new_for_hr: hr.id }}
            aria-label={`Chọn ${hr.fullname} cho phiên mới`}
          >
            ↗
          </Link>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={7} style={{ whiteSpace: 'normal', padding: '12px 20px' }}>
            <StageGrid item={hr} />
          </td>
        </tr>
      )}
    </>
  )
}

export default function HrManagerDashboard() {
  const [view, setView] = useState<'overview' | 'history'>('overview')
  const [activeTab, setActiveTab] = useState<'monitoring' | 'coordination'>(
    'monitoring',
  )
  const [activeKpi, setActiveKpi] = useState<
    'open' | 'alerts' | 'bottlenecks' | 'pending' | null
  >(null)
  const [onlyAlerts, setOnlyAlerts] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [expandedHrs, setExpandedHrs] = useState<string[]>([])
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [transferSession, setTransferSession] = useState('')
  const [notice, setNotice] = useState('')
  const [step, setStep] = useState<'detail' | 'investigate' | 'handoff'>(
    'detail',
  )
  const [investigated, setInvestigated] = useState('')
  const [explorerId, setExplorerId] = useState<string>()

  const query = useQuery({
    queryKey: ['recruitment-operations'],
    queryFn: async ({ signal }) => {
      const response = await HttpClient.getAxiosInstance().get<{
        data: Snapshot
      }>('api/v1/process-intelligence/operations', { signal })
      return response.data.data
    },
  })
  const snapshot = query.data

  const signals = useQuery({
    queryKey: ['operations-process-signals'],
    enabled: !!snapshot?.sessions,
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await HttpClient.getAxiosInstance().get<{
          data: { sessions: SignalSession[] }
        }>('api/v1/process-intelligence/operations/signals', { signal })
      ).data.data,
  })

  const {
    mined,
    sessions,
    alerts,
    bottlenecks,
    otherAlerts,
    missingHistory,
    stageKeys,
    stageLabels,
    queueTotals,
    rankedStaff,
    suggested,
    firstSuggested,
  } = deriveOperationsMetrics(snapshot, signals.data?.sessions)

  const visible = onlyAlerts ? alerts : sessions
  const activeId = visible.some((s) => s.id === selected)
    ? selected
    : visible[0]?.id
  const activeSession = visible.find((s) => s.id === activeId)

  const totalPendingCvs = queueTotals.reduce((a, b) => a + b, 0)
  const stageChartData = stageLabels.map((label, i) => ({
    name: label,
    count: queueTotals[i],
    fill: BRAND_GREEN,
  }))

  const statusDonut = [
    {
      name: 'Điểm nghẽn',
      count: signals.data ? bottlenecks.length : 0,
      fill: '#dc2626',
      unknown: !signals.data,
    },
    { name: 'Cảnh báo khác', count: otherAlerts, fill: '#d97706' },
    { name: 'Thiếu lịch sử', count: missingHistory, fill: '#CBD5E1' },
    {
      name: 'Chưa có cảnh báo',
      count: Math.max(0, sessions.length - alerts.length - missingHistory),
      fill: BRAND_GREEN,
    },
  ]

  const staffChartData = rankedStaff.map((hr) => {
    const row: Record<string, string | number> = {
      name: hr.fullname,
      sessions: hr.sessions,
    }
    stageKeys.forEach((key) => {
      row[stages[key]] = hr.queues[key]
    })
    return row
  })

  function openExplorer(id?: string) {
    setExplorerId(id)
    setView('history')
  }

  function refresh() {
    void query.refetch()
    if (snapshot?.sessions) void signals.refetch()
  }

  const chartTooltip = {
    backgroundColor: 'var(--hrmc-card)',
    border: '1px solid var(--hrmc-border)',
    color: 'var(--hrmc-text)',
    borderRadius: 8,
    fontSize: 12,
  }

  if (view === 'history') {
    return (
      <main className="ws-page hrmc">
        <div className="hrmc-heading">
          <div>
            <h1>Phân tích quy trình</h1>
          </div>
          <div className="hrmc-toolbar">
            <button
              type="button"
              className="hrmc-button"
              onClick={() => setView('overview')}
            >
              ← Quay lại tổng quan
            </button>
          </div>
        </div>
        <Suspense fallback={<Message text="Đang tải phân tích quy trình…" />}>
          <ProcessExplorer initialSessionId={explorerId} />
        </Suspense>
      </main>
    )
  }

  const staffChartHeight = Math.max(200, rankedStaff.length * 52 + 76)
  const isRefreshing = query.isFetching || signals.isFetching

  const kpis = [
    {
      id: 'open' as const,
      title: 'Phiên đang mở',
      value: snapshot?.sessions ? sessions.length : '—',
      icon: 'briefcase' as const,
      semantic: 'brand' as const,
      click: () => {
        setActiveKpi('open')
        setActiveTab('monitoring')
        setOnlyAlerts(false)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      id: 'alerts' as const,
      title: 'Cần chú ý',
      value: snapshot ? alerts.length : '—',
      icon: 'clock' as const,
      semantic: snapshot && alerts.length > 0 ? ('warning' as const) : ('neutral' as const),
      click: () => {
        setActiveKpi('alerts')
        setActiveTab('monitoring')
        setOnlyAlerts(true)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      id: 'bottlenecks' as const,
      title: 'Điểm nghẽn',
      value: signals.data ? bottlenecks.length : '—',
      icon: 'file' as const,
      semantic:
        signals.data && bottlenecks.length > 0
          ? ('danger' as const)
          : ('neutral' as const),
      click: () => {
        setActiveKpi('bottlenecks')
        setActiveTab('monitoring')
        setOnlyAlerts(true)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      id: 'pending' as const,
      title: 'CV đang chờ',
      value: snapshot ? totalPendingCvs : '—',
      icon: 'check' as const,
      semantic: 'deep-teal' as const,
      click: () => {
        setActiveKpi('pending')
        setActiveTab('monitoring')
        document
          .getElementById('hrmc-stages')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
  ]

  const activeSessionCode = activeSession
    ? formatSessionCode(activeSession.intake_code, activeSession.id)
    : null

  return (
    <main className="ws-page hrmc">
      {/* Slim SaaS Top Header */}
      <header className="hrmc-topbar">
        <div className="hrmc-topbar-left">
          <nav
            className="hrmc-tabs"
            role="tablist"
            aria-label="Phân hệ điều phối tuyển dụng"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'monitoring'}
              data-active={activeTab === 'monitoring'}
              onClick={() => setActiveTab('monitoring')}
              className="hrmc-tab"
            >
              Giám sát tuyển dụng
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'coordination'}
              data-active={activeTab === 'coordination'}
              onClick={() => setActiveTab('coordination')}
              className="hrmc-tab"
            >
              Điều phối HR
            </button>
          </nav>
        </div>
        <div className="hrmc-topbar-right">
          {snapshot?.as_of && (
            <span className="hrmc-updated">
              Cập nhật {formatOperationsDate(snapshot.as_of)}
            </span>
          )}
          <button
            type="button"
            className="hrmc-button"
            onClick={refresh}
            disabled={isRefreshing}
          >
            <span className={isRefreshing ? 'hrmc-spin' : ''}>
              <Glyph kind="refresh" />
            </span>
            {isRefreshing ? 'Đang làm mới…' : 'Làm mới'}
          </button>
        </div>
      </header>

      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <button
            key={k.title}
            type="button"
            onClick={k.click}
            data-active={activeKpi === k.id}
            className={`hrmc-kpi ${k.semantic}`}
          >
            <span className={`hrmc-icon ${k.semantic}`}>
              <Glyph kind={k.icon} />
            </span>
            <span className="hrmc-kpi-label">{k.title}</span>
            <strong>{k.value}</strong>
            <span className="hrmc-kpi-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </section>

      {notice && (
        <p role="status" className="hrmc-notice">
          {notice}
        </p>
      )}
      {query.isError && (
        <p role="alert" className="hrmc-error">
          Không tải được dữ liệu điều phối.{' '}
          <button type="button" onClick={refresh}>
            Thử lại
          </button>
        </p>
      )}
      {signals.isError && (
        <p className="hrmc-error">
          Chưa đọc được nhật ký quy trình. Vẫn có thể xem hạn tuyển và điều phối
          HR.
        </p>
      )}
      {!snapshot && query.isLoading && (
        <p role="status" className="hrmc-message">
          Đang kiểm tra phiên mở và phân công HR…
        </p>
      )}

      {snapshot && activeTab === 'monitoring' && (
        <div className="hrmc-grid">
          <Panel
            id="hrmc-stages"
            title="Hồ sơ chờ theo công đoạn"
            className="hrmc-eight"
          >
            <div className="hrmc-chart-totals">
              <div>
                <strong>{totalPendingCvs}</strong>
                <span>CV chờ</span>
              </div>
              <div>
                <strong>{alerts.length}</strong>
                <span>Phiên cần chú ý</span>
              </div>
              {signals.isFetching && <small>Đang đối chiếu nhật ký…</small>}
            </div>
            <div
              className="hrmc-chart"
              role="img"
              aria-label="Biểu đồ hồ sơ chờ theo công đoạn"
            >
              <svg
                width={0}
                height={0}
                aria-hidden="true"
                style={{ position: 'absolute', pointerEvents: 'none' }}
              >
                <defs>
                  <linearGradient
                    id="hrmcTealBarGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.95} />
                    <stop
                      offset="100%"
                      stopColor="#0D9488"
                      stopOpacity={0.95}
                    />
                  </linearGradient>
                </defs>
              </svg>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stageChartData}
                  margin={{ top: 12, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="var(--hrmc-grid)"
                    strokeDasharray="3 4"
                    vertical={false}
                  />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={chartTooltip} />
                  <Bar
                    dataKey="count"
                    name="CV đang chờ"
                    fill="url(#hrmcTealBarGrad)"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel
            id="hrmc-sla"
            title="Tình trạng phiên"
            className="hrmc-four"
          >
            <div className="hrmc-donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      sessions.length
                        ? statusDonut
                        : [{ name: 'Chưa có phiên', count: 1, fill: '#e2e8f0' }]
                    }
                    dataKey="count"
                    nameKey="name"
                    innerRadius="70%"
                    outerRadius="94%"
                    stroke="var(--hrmc-card)"
                    strokeWidth={4}
                    isAnimationActive={false}
                  >
                    {(sessions.length
                      ? statusDonut
                      : [{ fill: '#e2e8f0' }]
                    ).map((row, i) => (
                      <Cell key={i} fill={row.fill} />
                    ))}
                  </Pie>
                  {sessions.length > 0 && <Tooltip contentStyle={chartTooltip} />}
                </PieChart>
              </ResponsiveContainer>
              <div className="hrmc-donut-center">
                <strong>{sessions.length}</strong>
                <span>phiên mở</span>
              </div>
            </div>
            <ul className="hrmc-legend">
              {statusDonut.map((row) => (
                <li key={row.name}>
                  <span>
                    <i style={{ background: row.fill }} />
                    {row.name}
                  </span>
                  <strong>{row.unknown ? '—' : row.count}</strong>
                  <small>
                    {row.unknown || !sessions.length
                      ? '—'
                      : `${Math.round((row.count / sessions.length) * 100)}%`}
                  </small>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            id="hrmc-sessions"
            title="Danh mục phiên tuyển dụng"
            className="hrmc-six hrmc-table-panel"
            extra={
              <select
                aria-label="Lọc phiên"
                value={onlyAlerts ? 'alert' : 'all'}
                onChange={(e) => {
                  setOnlyAlerts(e.target.value === 'alert')
                  setStep('detail')
                }}
              >
                <option value="all">Tất cả phiên mở</option>
                <option value="alert">Phiên cần chú ý</option>
              </select>
            }
          >
            {!alerts.length && signals.isSuccess && sessions.length > 0 && (
              <p className="hrmc-notice hrmc-notice-inline">
                Không có cảnh báo.
              </p>
            )}
            {!visible.length ? (
              <Message text="Không có phiên trong danh mục này." />
            ) : (
              <div className="hrmc-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Vị trí / Mã phiên</th>
                      <th>HR phụ trách</th>
                      <th>Tiến độ / Chờ</th>
                      <th>Cảnh báo</th>
                      <th>
                        <span className="sr-only">Chi tiết</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((s) => {
                      const code = formatSessionCode(s.intake_code, s.id)
                      return (
                        <tr
                          key={s.id}
                          data-selected={activeId === s.id}
                          className="hrmc-row-clickable"
                          onClick={() => {
                            setSelected(s.id)
                            setStep('detail')
                          }}
                        >
                          <td>
                            <strong>{s.title}</strong>
                            <small title={code.full ? `Mã phiên: ${code.full}` : undefined}>
                              {code.short}
                            </small>
                          </td>
                          <td>
                            <div className="hrmc-person">
                              <span>{(s.hr_name || '?').slice(0, 1)}</span>
                              {s.hr_name || 'Chưa phân công'}
                            </div>
                          </td>
                          <td>
                            <strong>
                              {s.accepted}/{s.headcount} người
                            </strong>
                            <small>
                              {totalQueue(s.queues)} CV chờ · thiếu {s.missing}
                            </small>
                          </td>
                          <td>
                            <SessionBadges session={s} signal={mined.get(s.id)} />
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <Link
                              to="/recruitment-sessions"
                              search={{ session_id: s.id }}
                              aria-label={`Mở phiên ${s.title}`}
                            >
                              ↗
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <footer className="hrmc-panel-footer">
              <span>{visible.length} phiên hiển thị</span>
              <Link to="/recruitment-sessions">Xem tất cả phiên →</Link>
            </footer>
          </Panel>

          <Panel
            id="hrmc-session-detail"
            title={activeSession ? activeSession.title : 'Chi tiết phiên'}
            subtitle={activeSessionCode?.short}
            subtitleTitle={
              activeSessionCode?.full
                ? `Mã phiên: ${activeSessionCode.full}`
                : undefined
            }
            className="hrmc-six"
            extra={
              activeSession && (
                <Link
                  to="/recruitment-sessions"
                  search={{ session_id: activeSession.id }}
                  className="hrmc-text-button"
                >
                  Mở chi tiết phiên ↗
                </Link>
              )
            }
          >
            {!activeSession ? (
              <Message text="Chưa có phiên nào được chọn." />
            ) : (
              <SessionInspector
                session={activeSession}
                signal={mined.get(activeSession.id)}
                signalsLoaded={signals.isSuccess}
                onInvestigate={() => {
                  setInvestigated(activeSession.id)
                  setStep('investigate')
                }}
                onHandoff={() => setStep('handoff')}
                onCompareStaff={() => {
                  setActiveTab('coordination')
                  setTimeout(() => {
                    document
                      .getElementById('hrmc-hr-workload')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }, 50)
                }}
                onOpenExplorer={openExplorer}
              />
            )}
          </Panel>
        </div>
      )}

      {snapshot && activeTab === 'coordination' && (
        <div className="hrmc-grid">
          <Panel
            id="hrmc-hr-workload"
            title="Khối lượng công việc HR"
            className="hrmc-eight"
          >
            {!rankedStaff.length ? (
              <Message text="Chưa có tài khoản HR đang hoạt động để phân công." />
            ) : (
              <div
                style={{
                  maxHeight: 380,
                  overflowY: staffChartHeight > 380 ? 'auto' : 'hidden',
                  overflowX: 'hidden',
                }}
              >
                <div style={{ height: staffChartHeight, overflow: 'hidden' }}>
                  <ResponsiveContainer
                    width="100%"
                    height={staffChartHeight}
                    debounce={50}
                  >
                    <BarChart
                      data={staffChartData}
                      layout="vertical"
                      margin={{ top: 0, left: 0, right: 24, bottom: 0 }}
                      barSize={18}
                    >
                    <CartesianGrid
                      stroke="var(--hrmc-border)"
                      horizontal={false}
                      strokeDasharray="3 4"
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={chartTooltip} />
                    <Legend iconType="circle" iconSize={7} />
                    {stageLabels.map((label, i) => (
                      <Bar
                        key={label}
                        dataKey={label}
                        stackId="q"
                        fill={BRAND_STAGE_PALETTE[i]}
                        isAnimationActive={false}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title="Phân công & Bàn giao phiên"
            className="hrmc-four"
          >
            <div className="hrmc-assign-box">
              <div className="hrmc-assign-card">
                <div className="hrmc-eyebrow" style={{ marginBottom: 0 }}>
                  GỢI Ý PHÂN CÔNG PHIÊN MỚI
                </div>
                <strong>
                  {firstSuggested
                    ? suggested.map((hr) => hr.fullname).join(', ')
                    : 'Chọn HR phụ trách'}
                </strong>
                {firstSuggested ? (
                  <p>
                    Ít phiên sát hạn và CV chờ nhất ({firstSuggested.sessions}{' '}
                    → {firstSuggested.sessions + 1} phiên mở).
                  </p>
                ) : rankedStaff.length > 0 ? (
                  <p>Chưa đủ dữ liệu công đoạn để tự động gợi ý.</p>
                ) : (
                  <p>Chưa có tài khoản HR hợp lệ.</p>
                )}
                {firstSuggested && (
                  <Link
                    className="hrmc-button primary"
                    to="/recruitment-sessions"
                    search={{ new_for_hr: firstSuggested.id }}
                  >
                    Chọn HR cho phiên mới ↗
                  </Link>
                )}
              </div>

              <div className="hrmc-picker">
                <label htmlFor="hrmc-handoff-select">
                  Bàn giao phiên đang mở
                </label>
                <select
                  id="hrmc-handoff-select"
                  value={transferSession}
                  onChange={(e) => setTransferSession(e.target.value)}
                >
                  <option value="">Chọn phiên cần bàn giao</option>
                  {(snapshot.sessions ?? []).map((s) => {
                    const code = formatSessionCode(s.intake_code, s.id)
                    return (
                      <option key={s.id} value={s.id}>
                        {s.title} ({code.short})
                      </option>
                    )
                  })}
                </select>
                <button
                  type="button"
                  className="hrmc-button"
                  disabled={!transferSession}
                  onClick={() => setHandoffOpen(true)}
                >
                  Xem phương án bàn giao
                </button>
              </div>
            </div>
          </Panel>

          <Panel
            title="Danh sách HR phụ trách"
            className="hrmc-twelve hrmc-table-panel"
          >
            {!rankedStaff.length ? (
              <Message text="Chưa có tài khoản HR đang hoạt động để phân công." />
            ) : (
              <div className="hrmc-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>HR phụ trách</th>
                      <th>Phiên mở</th>
                      <th>CV đang chờ¹</th>
                      <th>Phiên gần hạn</th>
                      <th>Phiên quá hạn</th>
                      <th>Chỉ tiêu còn thiếu</th>
                      <th>
                        <span className="sr-only">Chọn phiên mới</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedStaff.map((hr) => (
                      <StaffRows
                        key={hr.id}
                        hr={hr}
                        expanded={expandedHrs.includes(hr.id)}
                        toggle={() =>
                          setExpandedHrs((ids) =>
                            ids.includes(hr.id)
                              ? ids.filter((id) => id !== hr.id)
                              : [...ids, hr.id],
                          )
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <footer className="hrmc-panel-footer">
              <span>¹ Chỉ tính CV đã xác định công đoạn.</span>
              <button
                type="button"
                className="hrmc-text-button"
                onClick={() => openExplorer()}
              >
                Mở phân tích quy trình & lịch sử điều tra ↗
              </button>
            </footer>
          </Panel>
        </div>
      )}

      {activeSession && investigated === activeSession.id && (
        <OperationsDrawer
          title="Điều tra bằng AI"
          subtitle={activeSession.title}
          open={step === 'investigate'}
          close={() => setStep('detail')}
        >
          <InvestigationPanel
            key={activeSession.id}
            coordination
            focus={activeSession.id}
            ids={[activeSession.id]}
            initialStage={
              mined
                .get(activeSession.id)
                ?.stage_signals.find((r) => r.bottleneck)?.stage
            }
            peers={(signals.data?.sessions ?? [])
              .filter(
                (r) =>
                  r.id !== activeSession.id &&
                  r.jd === mined.get(activeSession.id)?.jd,
              )
              .map((r) => ({
                id: r.id,
                title: `${r.title} · ${r.id.slice(-8)}`,
              }))}
            openSession={openExplorer}
            reviewHandoff={() => setStep('handoff')}
          />
        </OperationsDrawer>
      )}

      {activeSession && step === 'handoff' && (
        <OperationsDrawer
          title="Xem phương án bàn giao"
          subtitle={activeSession.title}
          close={() => setStep('detail')}
        >
          <HandoffPanel
            key={activeSession.id}
            sessionId={activeSession.id}
            onKeep={() => setStep('detail')}
            onApplied={() => {
              setNotice(`Đã cập nhật HR phụ trách phiên ${activeSession.title}`)
              setStep('detail')
              void query.refetch()
            }}
          />
        </OperationsDrawer>
      )}

      {transferSession && handoffOpen && (
        <OperationsDrawer
          title="Xem phương án bàn giao"
          close={() => setHandoffOpen(false)}
        >
          <HandoffPanel
            key={transferSession}
            sessionId={transferSession}
            onKeep={() => setHandoffOpen(false)}
            onApplied={() => {
              setNotice('Đã cập nhật HR phụ trách phiên.')
              setHandoffOpen(false)
              void query.refetch()
            }}
          />
        </OperationsDrawer>
      )}
    </main>
  )
}
