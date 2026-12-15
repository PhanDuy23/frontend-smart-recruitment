import type { CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  totalQueue,
  type Alert,
  type SignalSession,
} from '../../../process-intelligence/operationsModel'
import {
  Message,
  Panel,
  SessionBadges,
  SessionInspector,
  formatSessionCode,
} from './OperationsSubComponents'

export interface MonitoringTabProps {
  totalPendingCvs: number
  alerts: Alert[]
  sessions: Alert[]
  visible: Alert[]
  activeId?: string
  activeSession?: Alert
  activeSessionCode: { short: string; full: string } | null
  mined: Map<string, SignalSession>
  onlyAlerts: boolean
  signalsIsFetching: boolean
  signalsIsSuccess: boolean
  stageChartData: Array<{ name: string; count: number; fill: string }>
  statusDonut: Array<{
    name: string
    count: number
    fill: string
    unknown?: boolean
  }>
  chartTooltip: CSSProperties
  onChangeOnlyAlerts: (onlyAlerts: boolean) => void
  onSelectSession: (id: string) => void
  onInvestigate: (id: string) => void
  onHandoff: () => void
  onCompareStaff: () => void
  onOpenExplorer: (id?: string) => void
}

export function MonitoringTab({
  totalPendingCvs,
  alerts,
  sessions,
  visible,
  activeId,
  activeSession,
  activeSessionCode,
  mined,
  onlyAlerts,
  signalsIsFetching,
  signalsIsSuccess,
  stageChartData,
  statusDonut,
  chartTooltip,
  onChangeOnlyAlerts,
  onSelectSession,
  onInvestigate,
  onHandoff,
  onCompareStaff,
  onOpenExplorer,
}: MonitoringTabProps) {
  return (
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
          {signalsIsFetching && <small>Đang đối chiếu nhật ký…</small>}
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
              <linearGradient id="hrmcTealBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#0D9488" stopOpacity={0.95} />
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
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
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

      <Panel id="hrmc-sla" title="Tình trạng phiên" className="hrmc-four">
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
                {(sessions.length ? statusDonut : [{ fill: '#e2e8f0' }]).map(
                  (row, i) => (
                    <Cell key={i} fill={row.fill} />
                  ),
                )}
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
            onChange={(e) => onChangeOnlyAlerts(e.target.value === 'alert')}
          >
            <option value="all">Tất cả phiên mở</option>
            <option value="alert">Phiên cần chú ý</option>
          </select>
        }
      >
        {!alerts.length && signalsIsSuccess && sessions.length > 0 && (
          <p className="hrmc-notice hrmc-notice-inline">Không có cảnh báo.</p>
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
                      onClick={() => onSelectSession(s.id)}
                    >
                      <td>
                        <strong>{s.title}</strong>
                        <small
                          title={code.full ? `Mã phiên: ${code.full}` : undefined}
                        >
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
            signalsLoaded={signalsIsSuccess}
            onInvestigate={() => onInvestigate(activeSession.id)}
            onHandoff={onHandoff}
            onCompareStaff={onCompareStaff}
            onOpenExplorer={onOpenExplorer}
          />
        )}
      </Panel>
    </div>
  )
}
