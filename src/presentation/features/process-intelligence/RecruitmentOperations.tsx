import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import HttpClient from '@/infrastructure/http/HttpClient'
import HandoffPanel from './HandoffPanel'
import InvestigationPanel from './InvestigationPanel'
import './process.css'
import './operations.css'
import './operations-design.css'
import {
  Bars,
  StageLegend,
  StageColumns,
  SessionDonut,
  WorkloadBars,
  palette,
} from './OperationsCharts'

const ProcessExplorer = lazy(() => import('./ProcessExplorer'))
const stages = {
  intake: 'Tiếp nhận',
  screen: 'Sàng lọc',
  schedule: 'Xếp lịch',
  interview: 'Kết quả phỏng vấn',
  offer: 'Chuẩn bị offer',
  reply: 'Phản hồi offer',
}
type Queues = Record<keyof typeof stages, number>
type Coverage = { queues: Queues; unknown: number; unmatched: number }
const reasons = {
  overdue: 'Quá hạn tuyển',
  urgent: 'Còn tối đa 2 ngày',
  near: 'Còn tối đa 5 ngày',
}
type Alert = Coverage & {
  id: string
  title: string
  intake_code: string | null
  headcount: number
  accepted: number
  missing: number
  deadline: keyof typeof reasons | null
  needs_hr: boolean
  hr_name: string | null
  sla_due_at: string | null
  application_deadline: string | null
}
type Staff = Coverage & {
  id: string
  fullname: string
  sessions: number
  missing: number
  near: number
  overdue: number
}
type Snapshot = {
  new_session_candidates?: string[]
  sessions?: Alert[]
  as_of: string
  alerts: Alert[]
  staff: Staff[]
}
type StageSignal = {
  stage: string
  age: { n: number; median: number; p90: number }
  completed: { n: number; p90: number } | null
  bottleneck: boolean | null
  old_cases: number
}
const stepNames: Record<string, string> = {
  review: 'Tiếp nhận',
  screen: 'Sàng lọc',
  schedule: 'Xếp lịch',
}
type SignalSession = {
  id: string
  jd: string
  title: string
  stage_signals: StageSignal[]
  comparison: {
    anomaly: boolean | null
    z: number | null
    difference_hours: number | null
    peers: string[]
  }
  get_coverage: { total: number; live_ordered: number }
}
function signalLabel(stage: StageSignal) {
  if (stage.bottleneck)
    return stage.age.median >= 48
      ? 'Điểm nghẽn · chờ kéo dài'
      : 'Điểm nghẽn · vượt mốc lịch sử'
  if (stage.old_cases === 0) return 'Hàng chờ dưới 48 giờ'
  return 'Có hồ sơ chờ từ 48 giờ'
}
const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleString('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : 'Chưa đặt hạn'
const total = (q: Queues) => Object.values(q).reduce((a, b) => a + b, 0)

function StageCounts({
  item,
  highlighted = [],
}: {
  item: Coverage
  highlighted?: string[]
}) {
  return (
    <>
      <dl className="ro-stages">
        {(Object.keys(stages) as (keyof Queues)[]).map((k, i) => (
          <div
            key={k}
            data-bottleneck={highlighted.includes(
              k === 'intake' ? 'review' : k,
            )}
            style={{ backgroundColor: palette[i] + '19', color: palette[i] }}
          >
            <dt>{stages[k]}</dt>
            <dd>{item.queues[k]}</dd>
          </div>
        ))}
      </dl>
      {(item.unknown > 0 || item.unmatched > 0) && (
        <p className="ro-caution">
          Dữ liệu chưa đầy đủ · {item.unknown} CV chưa xác định công đoạn ·{' '}
          {item.unmatched} mã CV nhập chưa khớp hồ sơ trong phiên.
        </p>
      )}
    </>
  )
}

export function OperationsDrawer({
  title,
  subtitle,
  open = true,
  close,
  children,
}: {
  title: string
  subtitle?: string
  open?: boolean
  close: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog?.open) dialog?.showModal()
    if (!open && dialog?.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="ro-drawer"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.clientX < e.currentTarget.getBoundingClientRect().left
        )
          close()
      }}
    >
      <header>
        <div>
          <small>ĐIỀU PHỐI TUYỂN DỤNG</small>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button aria-label="Đóng" onClick={close}>
          ✕
        </button>
      </header>
      <div className="ro-drawer-content">{children}</div>
    </dialog>
  )
}

export default function RecruitmentOperations() {
  const [view, setView] = useState<'attention' | 'staff' | 'history'>(
    'attention',
  )
  const [onlyAlerts, setOnlyAlerts] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [expandedHrs, setExpandedHrs] = useState<string[]>([])
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [transferSession, setTransferSession] = useState('')
  const [notice, setNotice] = useState('')
  const [context, setContext] = useState<string>()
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
  const mined = new Map(signals.data?.sessions.map((r) => [r.id, r]))
  const alerts = (snapshot?.sessions ?? snapshot?.alerts ?? []).filter((s) => {
    const r = mined.get(s.id)
    return (
      s.deadline ||
      s.needs_hr ||
      r?.stage_signals.some((stage) => stage.bottleneck) ||
      (r?.comparison.anomaly && (r.comparison.z ?? 0) > 0)
    )
  })
  const [step, setStep] = useState<'detail' | 'investigate' | 'handoff'>(
    'detail',
  )
  const [investigated, setInvestigated] = useState('')
  const [explorerId, setExplorerId] = useState<string>()
  function openExplorer(id?: string) {
    setExplorerId(id)
    setView('history')
  }
  const sessions = snapshot?.sessions ?? snapshot?.alerts ?? []
  const visible = onlyAlerts ? alerts : sessions
  const activeId = visible.some((s) => s.id === selected)
    ? selected
    : visible[0]?.id
  const alertIds = new Set(alerts.map((s) => s.id))
  const bottlenecks = sessions.filter((s) =>
    mined.get(s.id)?.stage_signals.some((r) => r.bottleneck),
  )
  const bottleneckIds = new Set(bottlenecks.map((s) => s.id))
  const otherAlerts = alerts.filter((s) => !bottleneckIds.has(s.id)).length
  const missingHistory = sessions.filter(
    (s) => !alertIds.has(s.id) && !mined.get(s.id)?.get_coverage.live_ordered,
  ).length
  const queueTotals = Object.keys(stages).map((key) =>
    sessions.reduce((sum, s) => sum + s.queues[key as keyof Queues], 0),
  )
  const stageLabels = Object.values(stages)
  const source = sessions.find((s) => s.id === context)
  const rankedStaff = [...(snapshot?.staff ?? [])].sort(
    (a, b) =>
      Number(Boolean(a.unknown || a.unmatched)) -
        Number(Boolean(b.unknown || b.unmatched)) ||
      a.near + a.overdue - b.near - b.overdue ||
      total(a.queues) - total(b.queues) ||
      a.sessions - b.sessions,
  )
  const suggested = rankedStaff.filter((h) =>
    snapshot?.new_session_candidates?.includes(h.id),
  )
  const first = suggested[0]
  if (view === 'history')
    return (
      <>
        <button className="ro-link" onClick={() => setView('attention')}>
          ← Điều phối tuyển dụng
        </button>
        <Suspense fallback={<p role="status">Đang tải lịch sử…</p>}>
          <ProcessExplorer initialSessionId={explorerId} />
        </Suspense>
      </>
    )
  return (
    <main className="ro-page">
      <header className="ro-header">
        <div>
          <small className="ro-eyebrow">KHÔNG GIAN LÀM VIỆC / TUYỂN DỤNG</small>
          <h1>Điều phối tuyển dụng</h1>
          <p>Phát hiện vấn đề, điều tra bằng AI và phân bổ công việc.</p>
        </div>
        <div className="ro-refresh">
          {snapshot && <small>Cập nhật {date(snapshot.as_of)}</small>}
          <button
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch()
              if (snapshot?.sessions) void signals.refetch()
            }}
          >
            {query.isFetching ? 'Đang tải…' : '↻ Làm mới'}
          </button>
        </div>
      </header>
      <nav className="ro-nav" aria-label="Điều phối tuyển dụng">
        <button
          aria-pressed={view === 'attention'}
          onClick={() => setView('attention')}
        >
          Giám sát tuyển dụng
        </button>
        <button
          aria-pressed={view === 'staff'}
          onClick={() => {
            setView('staff')
            setContext(undefined)
          }}
        >
          Điều phối HR
        </button>
      </nav>
      {notice && (
        <p role="status" className="ro-context">
          {notice}
        </p>
      )}
      {query.isError && (
        <p role="alert" className="ro-caution">
          Không tải được dữ liệu điều phối. Hãy bấm Làm mới để thử lại.
        </p>
      )}
      {!snapshot && query.isLoading && (
        <p role="status">Đang kiểm tra phiên mở và phân công HR…</p>
      )}
      {snapshot && view === 'attention' && (
        <section className="ro-section" aria-label="Phiên cần chú ý">
          <div className="ro-metrics">
            {[
              ['▣', 'Phiên đang mở', snapshot.sessions ? sessions.length : '—'],
              ['⚑', 'Cần chú ý', alerts.length],
              ['◷', 'Điểm nghẽn', signals.data ? bottlenecks.length : '—'],
              ['▤', 'CV đang chờ', queueTotals.reduce((a, b) => a + b, 0)],
            ].map(([icon, label, value]) => (
              <div key={label} className="ro-metric">
                <span aria-hidden="true">{icon}</span>
                <b>{value}</b>
                <small>{label}</small>
              </div>
            ))}
          </div>
          <div className="ro-analytics">
            <SessionDonut
              count={sessions.length}
              counts={[
                [
                  'Điểm nghẽn',
                  signals.data ? bottlenecks.length : null,
                  '#e16b89',
                ],
                ['Cảnh báo khác', otherAlerts, '#e9a33b'],
                ['Thiếu lịch sử', missingHistory, '#8b9ab0'],
                [
                  'Chưa có cảnh báo',
                  sessions.length - alerts.length - missingHistory,
                  '#17ad9b',
                ],
              ]}
            />
            <StageColumns labels={stageLabels} values={queueTotals} />
          </div>
          <header className="ro-catalog-header">
            <div>
              <h2>Danh mục phiên tuyển dụng</h2>
              <p>Chọn phiên để xem căn cứ và hành động tiếp theo.</p>
            </div>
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
          </header>
          {signals.isFetching && (
            <p role="status">Đang đối chiếu nhật ký quy trình…</p>
          )}
          {signals.isError && (
            <p className="ro-caution">
              Chưa đọc được nhật ký quy trình. Vẫn có thể xem hạn tuyển và điều
              phối HR.
            </p>
          )}
          {!alerts.length && signals.isSuccess && sessions.length > 0 && (
            <p className="ro-empty">
              Các phiên đang mở chưa có cảnh báo theo dữ liệu hiện có.
            </p>
          )}
          <div className="ro-split">
            <div className="ro-card ro-session-list">
              <h3>Phiên đang mở</h3>
              {!visible.length && (
                <p className="ro-empty">Không có phiên trong danh mục này.</p>
              )}
              {visible.map((s) => (
                <article
                  className="ro-session"
                  data-selected={activeId === s.id}
                  key={s.id}
                >
                  <button
                    className="ro-session-toggle"
                    aria-expanded={activeId === s.id}
                    onClick={() => {
                      setSelected(s.id)
                      setStep('detail')
                    }}
                  >
                    <span>
                      <strong>{s.title}</strong>
                      <small>
                        {s.intake_code || s.id.slice(0, 8)} ·{' '}
                        {s.hr_name || 'Chưa có HR hợp lệ'}
                      </small>
                    </span>
                    <span className="ro-badges">
                      {s.deadline && (
                        <span className={'ro-pill ' + s.deadline}>
                          {reasons[s.deadline]}
                        </span>
                      )}
                      {mined
                        .get(s.id)
                        ?.stage_signals.some((r) => r.bottleneck) && (
                        <span className="ro-pill urgent">
                          Điểm nghẽn quan sát được
                        </span>
                      )}
                      {mined.get(s.id)?.comparison.anomaly &&
                        (mined.get(s.id)?.comparison.z ?? 0) > 0 && (
                          <span className="ro-pill near">
                            Tiếp nhận chậm hơn nhóm cùng JD
                          </span>
                        )}
                      {s.needs_hr && (
                        <span className="ro-pill">Cần phân công HR</span>
                      )}
                    </span>
                    <span className="ro-progress">
                      {s.accepted}/{s.headcount} người{' '}
                      <small>
                        {total(s.queues)} CV chờ · Còn thiếu {s.missing}
                      </small>
                    </span>
                    <progress
                      aria-label="Tiến độ tuyển"
                      max={Math.max(s.headcount, 1)}
                      value={Math.min(s.accepted, s.headcount)}
                    />
                  </button>
                </article>
              ))}
            </div>
            {visible
              .filter((s) => s.id === activeId)
              .map((s) => (
                <article className="ro-card" key={s.id}>
                  <div className="ro-detail">
                    <small className="ro-eyebrow">CHI TIẾT PHIÊN</small>
                    <h2>{s.title}</h2>
                    <p>{s.hr_name || 'Chưa có HR hợp lệ'}</p>
                    <progress
                      aria-label="Tiến độ tuyển"
                      max={Math.max(1, s.headcount)}
                      value={Math.min(s.accepted, s.headcount)}
                    />
                    <p>
                      <strong>{s.accepted} CV đã chấp nhận offer</strong> trên
                      chỉ tiêu {s.headcount} người.
                    </p>
                    <p>
                      Hạn tuyển đủ người: {date(s.sla_due_at)}　·　Hạn nhận CV:{' '}
                      {date(s.application_deadline)}
                    </p>
                    <h3>CV đang chờ theo công đoạn</h3>
                    <StageCounts
                      item={s}
                      highlighted={mined
                        .get(s.id)
                        ?.stage_signals.filter((r) => r.bottleneck)
                        .map((r) => r.stage)}
                    />
                    {signals.isSuccess &&
                      !mined.get(s.id)?.get_coverage.live_ordered && (
                        <p className="ro-caution">
                          Chưa có đủ lịch sử có thứ tự để phân tích tuổi chờ của
                          phiên.
                        </p>
                      )}
                    {mined.get(s.id)?.stage_signals.map((r) => (
                      <div key={r.stage}>
                        <h3>{stepNames[r.stage]} · Thời gian chờ (giờ)</h3>
                        <Bars
                          rows={[
                            ['Trung vị hiện tại', r.age.median, '#e16b89'],
                            [
                              'P90 lịch sử',
                              r.completed?.p90 ?? null,
                              '#4389ed',
                            ],
                          ]}
                        />
                      </div>
                    ))}
                    {mined.has(s.id) && (
                      <div className="ro-evidence">
                        <h3>Bằng chứng từ nhật ký</h3>
                        <button
                          className="ro-link"
                          onClick={() => openExplorer(s.id)}
                        >
                          Xem sơ đồ chuyển bước
                        </button>
                        <p>
                          {mined.get(s.id)!.get_coverage.live_ordered}/
                          {mined.get(s.id)!.get_coverage.total} hồ sơ có chuỗi
                          sự kiện trực tiếp, xác định được thứ tự.
                        </p>
                        {mined.get(s.id)!.stage_signals.length === 0 && (
                          <p>
                            Chưa quan sát được hàng chờ có mốc bắt đầu hợp lệ.
                          </p>
                        )}
                        {mined.get(s.id)!.stage_signals.map((r) => (
                          <p key={r.stage}>
                            <strong>
                              {stepNames[r.stage]} · {signalLabel(r)}
                            </strong>
                            <br />
                            {r.age.n} hồ sơ đang chờ, trung vị{' '}
                            {r.age.median.toFixed(1)} giờ, P90{' '}
                            {r.age.p90.toFixed(1)} giờ.{' '}
                            {r.completed
                              ? `P90 của ${r.completed.n} lượt đã qua bước: ${r.completed.p90.toFixed(1)} giờ.`
                              : ''}{' '}
                            {r.bottleneck === null
                              ? 'Chưa đủ mẫu so sánh.'
                              : ''}
                          </p>
                        ))}
                        {mined.get(s.id)!.comparison.difference_hours !=
                          null && (
                          <p>
                            Chênh lệch trung vị tiếp nhận với nhóm cùng JD:{' '}
                            {mined
                              .get(s.id)!
                              .comparison.difference_hours!.toFixed(1)}{' '}
                            giờ.
                          </p>
                        )}
                      </div>
                    )}
                    <div className="ro-actions">
                      <button
                        className="ro-primary"
                        onClick={() => {
                          setInvestigated(s.id)
                          setStep('investigate')
                        }}
                      >
                        Điều tra bằng AI
                      </button>
                      <button onClick={() => setStep('handoff')}>
                        Xem phương án bàn giao
                      </button>
                      <button
                        onClick={() => {
                          setContext(s.id)
                          setView('staff')
                        }}
                      >
                        So sánh khối lượng công việc HR
                      </button>
                      <Link
                        to="/recruitment-sessions"
                        search={{ session_id: s.id }}
                      >
                        Mở chi tiết phiên ↗
                      </Link>
                    </div>
                    {investigated === s.id && (
                      <OperationsDrawer
                        title="Điều tra bằng AI"
                        subtitle={s.title}
                        open={step === 'investigate'}
                        close={() => setStep('detail')}
                      >
                        <InvestigationPanel
                          key={s.id}
                          coordination
                          focus={s.id}
                          ids={[s.id]}
                          initialStage={
                            mined
                              .get(s.id)
                              ?.stage_signals.find((r) => r.bottleneck)?.stage
                          }
                          peers={(signals.data?.sessions ?? [])
                            .filter(
                              (r) =>
                                r.id !== s.id && r.jd === mined.get(s.id)?.jd,
                            )
                            .map((r) => ({
                              id: r.id,
                              title: r.title + ' · ' + r.id.slice(-8),
                            }))}
                          openSession={openExplorer}
                          reviewHandoff={() => setStep('handoff')}
                        />
                      </OperationsDrawer>
                    )}
                    {step === 'handoff' && (
                      <OperationsDrawer
                        title="Xem phương án bàn giao"
                        subtitle={s.title}
                        close={() => setStep('detail')}
                      >
                        <HandoffPanel
                          key={s.id}
                          sessionId={s.id}
                          onKeep={() => setStep('detail')}
                          onApplied={() => {
                            setNotice(
                              'Đã cập nhật HR phụ trách phiên ' + s.title,
                            )
                            setStep('detail')
                            void query.refetch()
                          }}
                        />
                      </OperationsDrawer>
                    )}
                  </div>
                </article>
              ))}
          </div>
        </section>
      )}
      {snapshot && view === 'staff' && (
        <section className="ro-section">
          <div className="ro-split ro-staff">
            <div className="ro-card">
              <h2>Khối lượng công việc HR</h2>
              <p>CV đang chờ đã xác định công đoạn</p>
              <WorkloadBars
                labels={stageLabels}
                rows={rankedStaff.map((h) => ({
                  id: h.id,
                  name: h.fullname,
                  values: Object.keys(stages).map(
                    (key) => h.queues[key as keyof Queues],
                  ),
                  detail:
                    h.sessions +
                    ' phiên mở · ' +
                    h.near +
                    ' gần hạn · ' +
                    h.overdue +
                    ' quá hạn',
                }))}
              />
              <StageLegend labels={stageLabels} />
            </div>
            <div className="ro-card ro-assign">
              <small className="ro-eyebrow">PHÂN CÔNG PHIÊN MỚI</small>
              <h2>
                {first
                  ? suggested.map((hr) => hr.fullname).join(', ')
                  : 'Chọn HR phụ trách'}
              </h2>
              <p className="ro-muted">
                So sánh công việc hiện tại trước khi chọn người phụ trách phiên
                mới.
              </p>
              {first && (
                <p className="ro-context">
                  Gợi ý xem trước cho phiên mới:{' '}
                  <strong>
                    {suggested.map((hr) => hr.fullname).join(', ')}
                  </strong>{' '}
                  · trong nhóm đủ dữ liệu, ưu tiên ít phiên sát/quá hạn, rồi ít
                  CV chờ đã biết và ít phiên mở. Nếu chọn: {first.sessions} →{' '}
                  {first.sessions + 1} phiên mở. Cần xác nhận khả dụng với HR.
                </p>
              )}
              {!first && rankedStaff.length > 0 && (
                <p className="ro-context">
                  Hồ sơ chưa rõ công đoạn. Vui lòng đối chiếu trước khi chọn HR
                  cho phiên mới.
                </p>
              )}
              {first && (
                <Link
                  className="ro-primary ro-button"
                  to="/recruitment-sessions"
                  search={{ new_for_hr: first.id }}
                >
                  Chọn HR cho phiên mới
                </Link>
              )}
              <hr />
              <h3>Bàn giao phiên đang mở</h3>
              {!!snapshot.sessions?.length && (
                <label className="ro-picker">
                  Xem bàn giao phiên đang mở{' '}
                  <select
                    value={transferSession}
                    onChange={(e) => setTransferSession(e.target.value)}
                  >
                    <option value="">Chọn phiên</option>
                    {snapshot.sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} · {s.intake_code || s.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                disabled={!transferSession}
                onClick={() => setHandoffOpen(true)}
              >
                Xem phương án
              </button>
            </div>
          </div>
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
          {source && (
            <p className="ro-context">
              Đang xem từ phiên <strong>{source.title}</strong> ·{' '}
              {source.intake_code || source.id.slice(0, 8)}{' '}
              <button className="ro-link" onClick={() => setView('attention')}>
                Quay lại phiên
              </button>
            </p>
          )}
          {snapshot.staff.length ? (
            <div className="ro-scroll ro-card ro-staff-table">
              <h2>Danh sách HR</h2>
              <table>
                <caption className="ro-sr">
                  Khối lượng công việc của HR đang hoạt động
                </caption>
                <thead>
                  <tr>
                    {[
                      'HR phụ trách',
                      'Phiên mở',
                      'CV đang chờ¹',
                      'Phiên gần hạn',
                      'Phiên quá hạn',
                      'Chỉ tiêu còn thiếu',
                      '',
                    ].map((t) => (
                      <th scope="col" key={t}>
                        {t}
                      </th>
                    ))}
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
              <p className="ro-muted">
                ¹ Chỉ tính CV đã xác định công đoạn. Chọn tên HR để xem từng
                hàng chờ và dữ liệu còn thiếu.
              </p>
            </div>
          ) : (
            <p className="ro-empty">
              Chưa có tài khoản HR đang hoạt động để phân công.
            </p>
          )}
        </section>
      )}
      <footer>
        <button className="ro-link" onClick={() => openExplorer()}>
          Mở phân tích quy trình và lịch sử điều tra ↗
        </button>
      </footer>
    </main>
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
        <th scope="row">
          <button className="ro-link" aria-expanded={expanded} onClick={toggle}>
            {hr.fullname} {expanded ? '−' : '+'}
          </button>
        </th>
        <td>{hr.sessions}</td>
        <td>
          {total(hr.queues)}
          {(hr.unknown > 0 || hr.unmatched > 0) && (
            <small>Độ phủ một phần</small>
          )}
        </td>
        <td>{hr.near}</td>
        <td>{hr.overdue}</td>
        <td>{hr.missing}</td>
        <td>
          <Link
            to="/recruitment-sessions"
            search={{ new_for_hr: hr.id }}
            aria-label={'Chọn ' + hr.fullname + ' cho phiên mới'}
          >
            Chọn cho phiên mới ↗
          </Link>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={7}>
            <StageCounts item={hr} />
          </td>
        </tr>
      )}
    </>
  )
}
