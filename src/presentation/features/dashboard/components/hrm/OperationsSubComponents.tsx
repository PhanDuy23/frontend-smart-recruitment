import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Bars } from '../../../process-intelligence/OperationsCharts'
import {
  formatOperationsDate,
  reasons,
  signalLabel,
  stages,
  stepNames,
  totalQueue,
  type Alert,
  type Coverage,
  type SignalSession,
  type Staff,
} from '../../../process-intelligence/operationsModel'

export const BRAND_GREEN = '#0D9488'
export const BRAND_STAGE_PALETTE = [
  '#0F766E',
  '#0D9488',
  '#14B8A6',
  '#2DD4BF',
  '#5EEAD4',
  '#CBD5E1',
]

export function formatSessionCode(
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

export function Glyph({
  kind,
}: {
  kind: 'briefcase' | 'file' | 'clock' | 'check' | 'refresh'
}) {
  const paths = {
    briefcase: 'M8 7V4h8v3M3 7h18v13H3zM3 12c6 3 12 3 18 0M11 12h2',
    file: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
    clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    check: 'm7 12 3 3 7-7M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 4v6h-6',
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

export function Panel({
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

export function Message({ text }: { text: string }) {
  return <p className="hrmc-message">{text}</p>
}

export function StageGrid({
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

export function SessionBadges({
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
      {hasBottleneck && <span className="hrmc-badge danger">Điểm nghẽn</span>}
      {hasAnomaly && (
        <span className="hrmc-badge warning">Tiếp nhận chậm</span>
      )}
      {session.needs_hr && (
        <span className="hrmc-badge neutral">Cần phân công HR</span>
      )}
    </div>
  )
}

export function SessionInspector({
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
        <p className="hrmc-error">Chưa đủ lịch sử để đo thời gian chờ.</p>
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

export function StaffRows({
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
            style={{
              background: 'none',
              border: 0,
              padding: 0,
              cursor: 'pointer',
              color: 'inherit',
            }}
          >
            <span>{hr.fullname.slice(0, 1)}</span>
            <strong style={{ maxWidth: 220 }}>{hr.fullname}</strong>
            <small style={{ margin: '0 0 0 4px' }}>
              {expanded ? '−' : '+'}
            </small>
          </button>
        </td>
        <td>{hr.sessions}</td>
        <td>
          <strong>{totalQueue(hr.queues)}</strong>
          {(hr.unknown > 0 || hr.unmatched > 0) && (
            <small>Độ phủ một phần</small>
          )}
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
