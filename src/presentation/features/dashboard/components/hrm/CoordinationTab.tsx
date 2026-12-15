import type { CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Alert, Staff } from '../../../process-intelligence/operationsModel'
import {
  BRAND_STAGE_PALETTE,
  Message,
  Panel,
  StaffRows,
  formatSessionCode,
} from './OperationsSubComponents'

export interface CoordinationTabProps {
  rankedStaff: Staff[]
  staffChartData: Array<Record<string, string | number>>
  staffChartHeight: number
  stageLabels: string[]
  chartTooltip: CSSProperties
  suggested: Staff[]
  firstSuggested?: Staff
  sessions: Alert[]
  transferSession: string
  expandedHrs: string[]
  onChangeTransferSession: (sessionId: string) => void
  onOpenHandoff: () => void
  onToggleExpandHr: (hrId: string) => void
  onOpenExplorer: () => void
}

export function CoordinationTab({
  rankedStaff,
  staffChartData,
  staffChartHeight,
  stageLabels,
  chartTooltip,
  suggested,
  firstSuggested,
  sessions,
  transferSession,
  expandedHrs,
  onChangeTransferSession,
  onOpenHandoff,
  onToggleExpandHr,
  onOpenExplorer,
}: CoordinationTabProps) {
  return (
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

      <Panel title="Phân công & Bàn giao phiên" className="hrmc-four">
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
                Ít phiên sát hạn và CV chờ nhất ({firstSuggested.sessions} →{' '}
                {firstSuggested.sessions + 1} phiên mở).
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
            <label htmlFor="hrmc-handoff-select">Bàn giao phiên đang mở</label>
            <select
              id="hrmc-handoff-select"
              value={transferSession}
              onChange={(e) => onChangeTransferSession(e.target.value)}
            >
              <option value="">Chọn phiên cần bàn giao</option>
              {sessions.map((s) => {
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
              onClick={onOpenHandoff}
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
                    toggle={() => onToggleExpandHr(hr.id)}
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
            onClick={onOpenExplorer}
          >
            Mở phân tích quy trình & lịch sử điều tra ↗
          </button>
        </footer>
      </Panel>
    </div>
  )
}
