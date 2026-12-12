import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import {
  getHrmAnalytics,
  getHrmWorkload,
  type AnalyticsPeriod,
  type HrmAnalytics,
} from '@/infrastructure/services/hrmAnalyticsApi'
import { formatDate } from '@/presentation/features/recruitment-sessions/helpers'
import './hrm-dashboard.css'

const periods = { week: 'Tuần này', month: 'Tháng này', year: 'Năm nay' }
const colors = ['#24946f', '#eca549', '#df626b', '#a4b0c0']
const stateNames: Record<string, string> = {
  DRAFT: 'Bản nháp',
  ACTIVE: 'Đang xử lý',
  CV_PASSED: 'Đạt vòng CV',
  CV_FAILED: 'Không đạt CV',
  INTERVIEW_PASSED: 'Đạt phỏng vấn',
  INTERVIEW_FAILED: 'Không đạt phỏng vấn',
  HIRED: 'Đã tuyển',
  ARCHIVED: 'Lưu trữ',
}
const statusColors = [
  '#a4b0c0',
  '#4792cb',
  '#24946f',
  '#df626b',
  '#6577c8',
  '#d8875b',
  '#197c5d',
  '#8b99aa',
]
type Page<T> = { items: T[]; total: number; page_size: number }
async function loadPages<T>(load: (page: number) => Promise<Page<T>>) {
  const first = await load(1)
  const items = [...first.items]
  for (let page = 2; page <= Math.ceil(first.total / first.page_size); page++)
    items.push(...(await load(page)).items)
  return items
}
function Glyph({ kind }: { kind: 'briefcase' | 'file' | 'clock' | 'check' }) {
  const paths = {
    briefcase: 'M8 7V4h8v3M3 7h18v13H3zM3 12c6 3 12 3 18 0M11 12h2',
    file: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
    clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    check: 'm7 12 3 3 7-7M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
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
  children,
  extra,
  className = '',
  id,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  extra?: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={`hrmc-panel ${className}`}>
      <header className="hrmc-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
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
function activityData(data: HrmAnalytics) {
  const results = []
  // API start is UTC; buckets use the local date in Vietnam.
  const first = new Date(new Date(data.start).getTime() + 7 * 3600_000)
  const end = new Date(new Date(data.generated_at).getTime() + 7 * 3600_000)
  const cvs = new Map(
    data.activity.map((row) => [row.date.slice(0, 10), row.count]),
  )
  const offers = new Map(
    data.offers.map((row) => [row.date.slice(0, 10), row.count]),
  )
  const current = new Date(first)
  while (current <= end) {
    const key = current.toISOString().slice(0, 10)
    results.push({
      date: key,
      label:
        data.bucket === 'month'
          ? `T${current.getUTCMonth() + 1}`
          : `${current.getUTCDate()}/${current.getUTCMonth() + 1}`,
      cvs: cvs.get(key) ?? 0,
      offers: offers.get(key) ?? 0,
    })
    if (data.bucket === 'month') current.setUTCMonth(current.getUTCMonth() + 1)
    else current.setUTCDate(current.getUTCDate() + 1)
  }
  return results
}
export default function HrManagerDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()
  const [period, setPeriod] = useState<AnalyticsPeriod>('month')
  const [showClosed, setShowClosed] = useState(false)
  const sessions = useQuery({
    queryKey: ['hrm-dashboard-sessions', user?.id, 'full'],
    queryFn: ({ signal }) =>
      loadPages((page) =>
        recruitmentSessionRepository.list({ page, page_size: 100 }, signal),
      ),
    staleTime: 60_000,
  })
  const jds = useQuery({
    queryKey: ['hrm-dashboard-jds', user?.id, 'full'],
    queryFn: ({ signal }) =>
      loadPages((page) =>
        hrManagerJdApi.list({ page, page_size: 100, search: '' }, signal),
      ),
    staleTime: 60_000,
  })
  const work = useQuery({
    queryKey: ['hrm-dashboard-workload', user?.id],
    queryFn: ({ signal }) => getHrmWorkload(signal),
    refetchInterval: 60_000,
    retry: false,
  })
  const analytics = useQuery({
    queryKey: ['hrm-analytics', user?.id, period],
    queryFn: ({ signal }) => getHrmAnalytics(period, signal),
    staleTime: 60_000,
    retry: false,
  })
  const open = (sessions.data ?? []).filter((s) => s.status === 'OPEN')
  const closed = (sessions.data ?? []).filter((s) => s.status === 'CLOSED')
  const sla = [
    { name: 'Còn trên 5 ngày', count: 0, fill: colors[0] },
    { name: 'Sắp hết hạn', count: 0, fill: colors[1] },
    { name: 'Đã quá hạn', count: 0, fill: colors[2] },
    { name: 'Chưa đặt thời hạn', count: 0, fill: colors[3] },
  ]
  const now = Date.now()
  const hr = new Map<
    string,
    { id: string; name: string; sessions: number; risks: number }
  >()
  const ranked = open
    .map((s) => {
      const delta = s.sla_due_at ? Date.parse(s.sla_due_at) - now : NaN
      const index = Number.isNaN(delta)
        ? 3
        : delta < 0
          ? 2
          : delta <= 5 * 86400_000
            ? 1
            : 0
      sla[index].count++
      const key = s.assigned_hr_id || 'unassigned'
      const entry = hr.get(key) ?? {
        id: key,
        name: s.assigned_hr_name || 'Chưa phân công',
        sessions: 0,
        risks: 0,
      }
      entry.sessions++
      if (index === 1 || index === 2) entry.risks++
      hr.set(key, entry)
      return { ...s, slaIndex: index }
    })
    .sort(
      (a, b) =>
        (a.sla_due_at ? Date.parse(a.sla_due_at) : Infinity) -
        (b.sla_due_at ? Date.parse(b.sla_due_at) : Infinity),
    )
  const tasks = work.data?.tasks ?? []
  const activity = analytics.data ? activityData(analytics.data) : []
  const states = (analytics.data?.states ?? []).map((row) => ({
    ...row,
    name: stateNames[row.status] ?? row.status,
  }))
  const totalCvs = states.reduce((sum, row) => sum + row.count, 0)
  const team = [...hr.values()].sort((a, b) => b.sessions - a.sessions)
  const visible = showClosed
    ? closed.map((s) => ({ ...s, slaIndex: 3 }))
    : ranked
  const kpis = [
    {
      title: 'Phiên đang hoạt động',
      value: sessions.isSuccess ? open.length : '—',
      text: 'Phiên đang mở hiện tại',
      icon: 'briefcase' as const,
      tone: 'green',
      click: () => {
        setShowClosed(false)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      title: 'JD cần xử lý',
      value: jds.isSuccess
        ? jds.data.filter((j) =>
            ['PENDING_COMPLETION', 'COMPLETED'].includes(j.status),
          ).length
        : '—',
      text: 'Hoàn thiện & phê duyệt',
      icon: 'file' as const,
      tone: 'blue',
      click: () => void navigate({ to: '/job-descriptions' }),
    },
    {
      title: 'Phiên gần / quá hạn',
      value: sessions.isSuccess ? sla[1].count + sla[2].count : '—',
      text: `${sla[2].count} quá hạn · ${sla[1].count} gần hạn`,
      icon: 'clock' as const,
      tone: 'amber',
      click: () =>
        document
          .getElementById('hrmc-sla')
          ?.scrollIntoView({ behavior: 'smooth' }),
    },
    {
      title: 'Phiên đã đóng',
      value: sessions.isSuccess ? closed.length : '—',
      text: 'Tổng số phiên ở trạng thái đóng',
      icon: 'check' as const,
      tone: 'slate',
      click: () => {
        setShowClosed(true)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
  ]
  function refresh() {
    void sessions.refetch()
    void jds.refetch()
    void work.refetch()
    void analytics.refetch()
  }
  const chartTooltip = {
    backgroundColor: 'var(--hrmc-card)',
    border: '1px solid var(--hrmc-border)',
    color: 'var(--hrmc-text)',
    borderRadius: 10,
    fontSize: 12,
  }
  const chartState = analytics.isError
    ? 'Không tải được thống kê. Bấm Cập nhật để thử lại.'
    : analytics.isPending
      ? 'Đang tổng hợp dữ liệu…'
      : ''
  return (
    <main className="ws-page hrmc">
      <header className="hrmc-heading">
        <div>
          <div className="hrmc-eyebrow">
            SMART RECRUITMENT <span>/</span> HR MANAGER
          </div>
          <h1>Tổng quan tuyển dụng</h1>
          <p>Điều hành tuyển dụng từ dữ liệu thực tế.</p>
        </div>
        <div className="hrmc-toolbar">
          <button onClick={refresh} className="hrmc-button">
            ↻ Cập nhật
          </button>
          <Link className="hrmc-button primary" to="/recruitment-sessions">
            Quản lý phiên ↗
          </Link>
        </div>
      </header>
      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <button key={k.title} onClick={k.click} className="hrmc-kpi">
            <span className={`hrmc-icon ${k.tone}`}>
              <Glyph kind={k.icon} />
            </span>
            <span className="hrmc-kpi-label">{k.title}</span>
            <strong>{k.value}</strong>
            <span className="hrmc-kpi-note">{k.text}</span>
            <span className="hrmc-kpi-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </section>
      {(sessions.isError || jds.isError) && (
        <p role="alert" className="hrmc-error">
          Một phần số liệu chưa tải được.{' '}
          <button onClick={refresh}>Thử lại</button>
        </p>
      )}
      <div className="hrmc-grid">
        <Panel
          title="Hoạt động tuyển dụng"
          subtitle="Hồ sơ và Offer được tạo theo thời gian · giờ Việt Nam"
          className="hrmc-eight"
          extra={
            <select
              aria-label="Kỳ thống kê hoạt động"
              value={period}
              onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
            >
              {Object.entries(periods).map(([value, name]) => (
                <option value={value} key={value}>
                  {name}
                </option>
              ))}
            </select>
          }
        >
          <div className="hrmc-chart-totals">
            <div>
              <strong>
                {analytics.isSuccess
                  ? activity.reduce((n, d) => n + d.cvs, 0)
                  : '—'}
              </strong>
              <span>Hồ sơ được tạo</span>
            </div>
            <div>
              <strong>
                {analytics.isSuccess
                  ? activity.reduce((n, d) => n + d.offers, 0)
                  : '—'}
              </strong>
              <span>Offer được tạo</span>
            </div>
            <small>
              {analytics.data
                ? `Cập nhật ${new Date(analytics.data.generated_at).toLocaleTimeString('vi-VN')}`
                : ''}
            </small>
          </div>
          {chartState ? (
            <Message text={chartState} />
          ) : (
            <div
              className="hrmc-chart"
              role="img"
              aria-label="Biểu đồ hồ sơ và Offer được tạo theo kỳ đã chọn"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={activity}
                  margin={{ top: 12, right: 10, left: -23, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="hrmc-area" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#24946f"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="100%"
                        stopColor="#24946f"
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke="var(--hrmc-border)"
                    strokeDasharray="3 4"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={chartTooltip}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.date ?? ''
                    }
                  />
                  <Legend iconType="circle" iconSize={7} />
                  <Area
                    name="Hồ sơ được tạo"
                    dataKey="cvs"
                    stroke="#24946f"
                    fill="url(#hrmc-area)"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                  <Area
                    name="Offer được tạo"
                    dataKey="offers"
                    stroke="#6577c8"
                    fill="transparent"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel
          title="Thời hạn tuyển dụng"
          subtitle="Phiên đang mở · hiện tại"
          className="hrmc-four"
          id="hrmc-sla"
        >
          {sessions.isPending ? (
            <Message text="Đang tải thời hạn tuyển dụng…" />
          ) : sessions.isError ? (
            <Message text="Chưa tải được thời hạn tuyển dụng." />
          ) : (
            <>
              <div className="hrmc-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={
                        open.length
                          ? sla
                          : [
                              {
                                name: 'Chưa có phiên',
                                count: 1,
                                fill: '#e3e7ec',
                              },
                            ]
                      }
                      dataKey="count"
                      nameKey="name"
                      innerRadius="70%"
                      outerRadius="94%"
                      stroke="var(--hrmc-card)"
                      strokeWidth={4}
                      isAnimationActive={false}
                    >
                      {(open.length ? sla : [{ fill: '#e3e7ec' }]).map(
                        (row, i) => (
                          <Cell key={i} fill={row.fill} />
                        ),
                      )}
                    </Pie>
                    {open.length > 0 && <Tooltip contentStyle={chartTooltip} />}
                  </PieChart>
                </ResponsiveContainer>
                <div className="hrmc-donut-center">
                  <strong>{open.length}</strong>
                  <span>phiên đang mở</span>
                </div>
              </div>
              <ul className="hrmc-legend">
                {sla.map((row) => (
                  <li key={row.name}>
                    <span>
                      <i style={{ background: row.fill }} />
                      {row.name}
                    </span>
                    <strong>{row.count}</strong>
                    <small>
                      {open.length
                        ? Math.round((row.count / open.length) * 100)
                        : 0}
                      %
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        <Panel
          id="hrmc-sessions"
          title={showClosed ? 'Phiên đã đóng' : 'Theo dõi phiên tuyển dụng'}
          subtitle="Hiện trạng · tối đa 5 phiên, ưu tiên thời hạn gần nhất"
          className="hrmc-eight hrmc-table-panel"
          extra={
            <button
              className="hrmc-text-button"
              onClick={() => setShowClosed(!showClosed)}
            >
              {showClosed ? 'Đang mở' : 'Đã đóng'} ⇄
            </button>
          }
        >
          {sessions.isPending ? (
            <Message text="Đang tải phiên…" />
          ) : sessions.isError ? (
            <Message text="Chưa tải được phiên." />
          ) : !visible.length ? (
            <Message text="Chưa có phiên trong danh sách này." />
          ) : (
            <div className="hrmc-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Vị trí / Mã phiên</th>
                    <th>HR phụ trách</th>
                    <th>Hồ sơ</th>
                    <th>Hạn tuyển dụng</th>
                    <th>Trạng thái</th>
                    <th>
                      <span className="sr-only">Chi tiết</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.slice(0, 5).map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.jd_role || 'Vị trí tuyển dụng'}</strong>
                        <small>{s.intake_code || s.id.slice(0, 8)}</small>
                      </td>
                      <td>
                        <div className="hrmc-person">
                          <span>{(s.assigned_hr_name || '?').slice(0, 1)}</span>
                          {s.assigned_hr_name || 'Chưa gán'}
                        </div>
                      </td>
                      <td>
                        <strong>{s.total_cv_count || 0}</strong>
                        <small>{s.pending_cv_count || 0} chờ tiếp nhận</small>
                      </td>
                      <td>{s.sla_due_at ? formatDate(s.sla_due_at) : '—'}</td>
                      <td>
                        <span
                          className={`hrmc-badge ${showClosed ? 'neutral' : ['good', 'warning', 'danger', 'neutral'][s.slaIndex]}`}
                        >
                          {showClosed ? 'Đã đóng' : sla[s.slaIndex].name}
                        </span>
                      </td>
                      <td>
                        <Link
                          to="/recruitment-sessions"
                          search={{ session_id: s.id }}
                          aria-label={`Mở phiên ${s.jd_role}`}
                        >
                          ↗
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <footer className="hrmc-panel-footer">
            <span>{showClosed ? closed.length : open.length} phiên</span>
            <Link to="/recruitment-sessions">Xem tất cả →</Link>
          </footer>
        </Panel>
        <Panel
          title="Công việc ưu tiên"
          subtitle="Theo mức ưu tiên từ hệ thống · hiện tại"
          className="hrmc-four"
        >
          {work.isPending ? (
            <Message text="Đang kiểm tra…" />
          ) : work.isError ? (
            <button className="hrmc-button" onClick={() => void work.refetch()}>
              Tải lại công việc
            </button>
          ) : !tasks.length ? (
            <Message text="Chưa phát hiện việc cần chú ý." />
          ) : (
            <div className="hrmc-tasks">
              {tasks.map((task) => (
                <button
                  key={task.kind}
                  className={`hrmc-task p${task.priority}`}
                  onClick={() =>
                    void navigate({
                      to:
                        task.destination === 'requests'
                          ? '/job-descriptions'
                          : task.destination === 'offers'
                            ? '/offers'
                            : '/recruitment-sessions',
                    })
                  }
                >
                  <span className="hrmc-task-icon">
                    <Glyph
                      kind={
                        task.kind.startsWith('JD')
                          ? 'file'
                          : task.kind.includes('DEADLINE')
                            ? 'clock'
                            : 'briefcase'
                      }
                    />
                  </span>
                  <span className="hrmc-task-body">
                    <strong>{task.label}</strong>
                    <small>
                      {
                        ['', 'Ưu tiên cao', 'Cần chú ý', 'Thông thường'][
                          task.priority
                        ]
                      }
                    </small>
                  </span>
                  <b>{task.count}</b>
                  <span>›</span>
                </button>
              ))}
            </div>
          )}
        </Panel>
        <Panel
          title="Phân bố hồ sơ"
          subtitle="Trạng thái hiện tại của toàn bộ CV đang lưu"
          className="hrmc-six"
        >
          {chartState ? (
            <Message text={chartState} />
          ) : !totalCvs ? (
            <Message text="Chưa có hồ sơ để thống kê." />
          ) : (
            <>
              <div className="hrmc-distribution">
                {states.map((row, i) => (
                  <div
                    key={row.status}
                    style={{
                      flex: row.count,
                      backgroundColor: statusColors[i % statusColors.length],
                    }}
                    title={`${row.name}: ${row.count}`}
                  />
                ))}
              </div>
              <div className="hrmc-state-grid">
                {states.map((row, i) => (
                  <div key={row.status}>
                    <span>
                      <i
                        style={{
                          background: statusColors[i % statusColors.length],
                        }}
                      />
                      {row.name}
                    </span>
                    <strong>
                      {row.count}
                      <small>{Math.round((row.count / totalCvs) * 100)}%</small>
                    </strong>
                  </div>
                ))}
              </div>
              <footer className="hrmc-panel-footer">
                <span>Tổng {totalCvs} hồ sơ</span>
                <span>Phân bố theo trạng thái hiện tại</span>
              </footer>
            </>
          )}
        </Panel>
        <Panel
          title="Phân công trong đội ngũ HR"
          subtitle="Số phiên đang mở theo HR · hiện tại"
          className="hrmc-six"
        >
          {sessions.isError ? (
            <Message text="Chưa tải được phân công." />
          ) : !team.length ? (
            <Message
              text={
                sessions.isPending
                  ? 'Đang tải phân công…'
                  : 'Chưa có phiên đang mở.'
              }
            />
          ) : (
            <div
              style={{
                height: Math.max(145, Math.min(360, team.length * 45 + 55)),
                overflowY: 'auto',
              }}
            >
              <ResponsiveContainer
                width="100%"
                height={Math.max(145, team.length * 45 + 55)}
              >
                <BarChart
                  data={team}
                  layout="vertical"
                  margin={{ top: 0, left: 0, right: 30, bottom: 0 }}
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
                    width={95}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={chartTooltip} />
                  <Bar
                    dataKey="sessions"
                    name="Phiên đang mở"
                    fill="#24946f"
                    radius={[0, 4, 4, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </main>
  )
}
