import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getFormattedErrorMessage } from '@/application/dto/response/ErrorResponse'
import HttpClient from '@/infrastructure/http/HttpClient'
import InvestigationPanel from './InvestigationPanel'
import {
  activities,
  choiceNames,
  PiIcon,
  ScopePicker,
  type Activity,
} from './WorkspaceControls'
import './process.css'

type Stats = {
  n: number
  median: number
  p90: number
  iqr: number
  mad: number
}
type Node = { name: string; count: number; evidence: [string, number][] }
type Stage = {
  stage: string
  open_age: Stats | null
  completed_wait: Stats | null
  bottleneck: boolean | null
  open_evidence: [string, number, number][]
}
type Edge = {
  source: string
  target: string
  frequency: number
  cases: number
  wait_hours: Stats
  evidence: [string, number, number, number][]
}
type Session = {
  id: string
  jd: string
  total: number
  title: string
  opened: string
  status: string
  pressure_hours: number
  waiting: number
  get_coverage: {
    total: number
    ordered: number
    live_ordered: number
    observed: number
    ambiguous: number
  }
  comparison: { peers: string[]; z: number | null; anomaly: boolean | null }
  baseline: Stats | null
  bottlenecks: Pick<Stage, 'stage' | 'open_age' | 'completed_wait'>[]
}
type Detail = Session & {
  inspect_flow: {
    nodes: Node[]
    stages: Stage[]
    edges: Edge[]
    queues: { stage: string; age_hours: Stats }[]
  }
  inspect_variants: {
    path: string[]
    kind: string
    count: number
    cases: string[]
  }[]
  deviations: {
    case: string
    activity: string
    place: string
    event_id: number
  }[]
  events: {
    id: number
    cv_id: string
    occurred_at: string
    origin: string
    source_table: string
    source_id: string
    activity: string
  }[]
}
type Result<T> = {
  sessions: T[]
  as_of: string
  common_bottlenecks: Record<string, string[]>
}
const stageName = (s: string) =>
  ({ review: 'Tiếp nhận', screen: 'Sàng lọc', schedule: 'Ghi nhận lịch' })[s] ??
  s
const labels: Record<string, string> = {
  import: 'Nhập hồ sơ',
  accept: 'Tiếp nhận',
  reject: 'Từ chối tiếp nhận',
  screening_passed: 'Đạt sàng lọc',
  screening_rejected: 'Loại khi sàng lọc',
  'email.sent': 'Gửi thư',
  'interview.schedule_set': 'Nhập lịch',
  'interview.schedule_edited': 'Chỉnh lịch',
  'interview.schedule_removed': 'Gỡ lịch',
  INTERVIEW_FAILED: 'Loại phỏng vấn',
  INTERVIEW_PASSED: 'Đạt phỏng vấn',
  PENDING_OFFER: 'Chuẩn bị offer',
  'offer.created': 'Tạo offer',
  OFFER_SET: 'Thiết lập offer',
  OFFER_SENT: 'Gửi offer',
  ACCEPTED: 'Chấp nhận offer',
  REJECTED: 'Từ chối offer',
  CANCELLED: 'Hủy offer',
}
const label = (k: string) => labels[k] ?? k
async function read<T>(path: string, signal: AbortSignal) {
  const r = await HttpClient.getAxiosInstance().get<{ data: Result<T> }>(
    `api/v1/process-intelligence/${path}`,
    { signal },
  )
  return r.data.data
}
const fmt = (n: number) =>
  n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
const stamp = (s: string) => new Date(s).toLocaleString('vi-VN')
function Explorer({ s }: { s: Detail }) {
  const initialStep: Record<string, string> = {
    review: 'import',
    screen: 'accept',
    schedule: 'screening_passed',
  }
  const [selection, select] = useState(
      initialStep[s.bottlenecks[0]?.stage] ?? '',
    ),
    [zoom, setZoom] = useState(1),
    [caseId, pickCase] = useState('')
  const pane = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; left: number; top: number } | null>(
      null,
    )
  const { nodes, edges, queues } = s.inspect_flow
  const ordered = [...nodes].sort(
    (a, b) =>
      Object.keys(labels).indexOf(a.name) - Object.keys(labels).indexOf(b.name),
  )
  const pos = (k: string) => {
    const i = ordered.findIndex((n) => n.name === k)
    return { x: 110 + (i % 3) * 235, y: 62 + Math.floor(i / 3) * 115 }
  }
  const selectedEdge = edges.find(
    (e) => e.source + '>' + e.target === selection,
  )
  const selectedNode = nodes.find((n) => n.name === selection)
  const refs = selectedEdge?.evidence ?? selectedNode?.evidence ?? []
  const cases = [...new Set(refs.map((r) => r[0]))]
  const height = Math.max(200, Math.ceil(nodes.length / 3) * 115)
  const choose = (key: string) => {
    select(key)
    pickCase('')
  }
  return (
    <>
      <div className="pi-layout">
        <section className="pi-box">
          <header>
            <h2>Hành trình quan sát</h2>
            <div>
              <button
                aria-label="Thu nhỏ"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              >
                −
              </button>{' '}
              {Math.round(zoom * 100)}%{' '}
              <button
                aria-label="Phóng to"
                onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
              >
                +
              </button>
            </div>
          </header>
          <div
            className="pi-map"
            ref={pane}
            onPointerDown={(e) => {
              if (
                (e.target as Element).closest('[role=button]') ||
                !pane.current
              )
                return
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                left: pane.current.scrollLeft,
                top: pane.current.scrollTop,
              }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (d && pane.current) {
                pane.current.scrollLeft = d.left + d.x - e.clientX
                pane.current.scrollTop = d.top + d.y - e.clientY
              }
            }}
            onPointerUp={() => {
              drag.current = null
            }}
            onPointerCancel={() => {
              drag.current = null
            }}
          >
            {!nodes.length && (
              <p>Chưa có hoạt động truy vết được cho phiên này.</p>
            )}
            <svg
              width={690 * zoom}
              height={height * zoom}
              viewBox={`0 0 690 ${height}`}
              aria-label="Sơ đồ các bước có ghi nhận"
            >
              <defs>
                <marker
                  id="pi-arrow"
                  markerWidth="7"
                  markerHeight="6"
                  refX="7"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L7,3 L0,6" fill="#63897a" />
                </marker>
              </defs>
              {edges.map((e, i) => {
                const a = pos(e.source),
                  b = pos(e.target),
                  key = e.source + '>' + e.target
                const d =
                  e.source === e.target
                    ? `M${a.x - 30} ${a.y - 20} c-15,-46 75,-46 60,0`
                    : `M${a.x} ${a.y + 20} Q${(a.x + b.x) / 2 + 22 + (i % 3) * 12} ${(a.y + b.y) / 2 + 46} ${b.x} ${b.y - 20}`
                return (
                  <g
                    key={key}
                    role="button"
                    tabIndex={0}
                    aria-label={label(e.source) + ' → ' + label(e.target)}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault()
                        choose(key)
                      }
                    }}
                    onClick={() => choose(key)}
                  >
                    <path
                      d={d}
                      stroke="transparent"
                      strokeWidth="14"
                      fill="none"
                    />
                    <path
                      d={d}
                      stroke={key === selection ? '#e18123' : '#63897a'}
                      strokeWidth={key === selection ? 3 : 1.5}
                      fill="none"
                      markerEnd="url(#pi-arrow)"
                    >
                      <title>{e.frequency} lượt</title>
                    </path>
                  </g>
                )
              })}
              {ordered.map((n) => {
                const p = pos(n.name)
                return (
                  <g
                    key={n.name}
                    role="button"
                    tabIndex={0}
                    onClick={() => choose(n.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        choose(n.name)
                      }
                    }}
                  >
                    <rect
                      x={p.x - 87}
                      y={p.y - 20}
                      width="174"
                      height="40"
                      rx="8"
                      fill={selection === n.name ? '#224c3b' : '#edf6f0'}
                      stroke="#7aa68f"
                    />
                    <text
                      x={p.x}
                      y={p.y + 5}
                      textAnchor="middle"
                      fill={selection === n.name ? 'white' : '#244632'}
                    >
                      {label(n.name)} · {n.count}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </section>
        <aside className="pi-box">
          <h2>
            {selectedEdge
              ? label(selectedEdge.source) + ' → ' + label(selectedEdge.target)
              : selectedNode
                ? label(selectedNode.name)
                : 'Chi tiết bước'}
          </h2>
          <p>
            {s.get_coverage.ordered}/{s.get_coverage.total} hồ sơ có chuỗi xác
            định thứ tự · {s.get_coverage.ambiguous} chuỗi trùng mốc
          </p>
          {selectedEdge ? (
            <div>
              <p>
                {selectedEdge.frequency} lượt · {cases.length} hồ sơ
                <br />
                Thời gian trung vị giữa hai bước là{' '}
                {fmt(selectedEdge.wait_hours.median)} giờ.
              </p>
              <details>
                <summary>Độ phân tán thời gian</summary>
                <p>
                  P90 {fmt(selectedEdge.wait_hours.p90)} giờ · IQR{' '}
                  {fmt(selectedEdge.wait_hours.iqr)} giờ · MAD{' '}
                  {fmt(selectedEdge.wait_hours.mad)} giờ
                </p>
              </details>
            </div>
          ) : selectedNode ? (
            <p>
              {selectedNode.count} lượt · {cases.length} hồ sơ
            </p>
          ) : (
            <p>Chọn bước hoặc đường nối để xem hồ sơ và bằng chứng.</p>
          )}
          {queues.map((q) => (
            <p key={q.stage}>
              Chờ{' '}
              {q.stage === 'review'
                ? 'tiếp nhận'
                : q.stage === 'screen'
                  ? 'sàng lọc'
                  : 'ghi nhận lịch'}{' '}
              · {q.age_hours.n} hồ sơ · trung vị {fmt(q.age_hours.median)} giờ
            </p>
          ))}
          {cases.length > 0 && (
            <select
              aria-label="Chọn hồ sơ"
              value={caseId}
              onChange={(e) => pickCase(e.target.value)}
            >
              <option value="">Chọn hồ sơ ({cases.length})</option>
              {cases.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </aside>
      </div>
      <details className="pi-box">
        <summary>Thời gian qua bước và hàng chờ</summary>
        {s.inspect_flow.stages.length === 0 && (
          <p>Chưa có đủ mốc đầu và cuối bước.</p>
        )}
        {s.inspect_flow.stages.map((stage) => (
          <p key={stage.stage}>
            <strong>{stageName(stage.stage)}</strong> ·{' '}
            {stage.open_age
              ? stage.open_age.n + ' hồ sơ chờ'
              : s.total > 0 && !s.get_coverage.live_ordered
                ? 'Chưa đủ mốc để đo hàng chờ'
                : 'Chưa ghi nhận hồ sơ chờ'}
            {stage.open_age &&
              ' · tuổi chờ trung vị ' + fmt(stage.open_age.median) + ' giờ'}
            {stage.completed_wait &&
              ' · P90 đã hoàn tất ' +
                fmt(stage.completed_wait.p90) +
                ' giờ (' +
                stage.completed_wait.n +
                ' lượt)'}
            {' · '}
            {stage.bottleneck === null
              ? 'Chưa đủ mẫu đối chiếu'
              : stage.bottleneck
                ? 'Cần điều tra điểm nghẽn'
                : 'Trong ngưỡng quan sát'}
            {stage.open_evidence.length > 0 && (
              <button onClick={() => pickCase(stage.open_evidence[0][0])}>
                Xem hồ sơ chờ
              </button>
            )}
          </p>
        ))}
      </details>
      {caseId && (
        <section className="pi-box">
          <h2>Lịch sử hồ sơ {caseId.slice(0, 8)}</h2>
          {s.events
            .filter((e) => e.cv_id === caseId)
            .map((e) => (
              <p key={e.id}>
                {stamp(e.occurred_at)} · {e.activity} · {e.origin} ·{' '}
                {e.source_table} #{e.source_id}
              </p>
            ))}
        </section>
      )}
      <details className="pi-box">
        <summary>Biến thể hành trình ({s.inspect_variants.length})</summary>
        {s.inspect_variants.map((v, i) => (
          <p key={i}>
            {v.count} hồ sơ ·{' '}
            {
              {
                completed: 'Đã kết thúc',
                prefix: 'Đang mở',
                incomplete: 'Thiếu mốc',
                ambiguous: 'Chưa rõ thứ tự',
              }[v.kind]
            }{' '}
            · {v.path.map(label).join(' → ')}{' '}
            <button onClick={() => pickCase(v.cases[0])}>Xem hồ sơ mẫu</button>
          </p>
        ))}
      </details>
      <details className="pi-box">
        <summary>Chuyển bước cần đối soát ({s.deviations.length})</summary>
        {s.deviations.map((d) => (
          <p key={d.event_id}>
            {label(d.activity)} · vị trí token {d.place}{' '}
            <button onClick={() => pickCase(d.case)}>
              Xem nguồn #{d.event_id}
            </button>
          </p>
        ))}
      </details>
    </>
  )
}
export default function ProcessExplorer({
  initialSessionId,
}: { initialSessionId?: string } = {}) {
  const [scope, setScope] = useState<string[]>(
    initialSessionId ? [initialSessionId] : [],
  )
  const [tab, setTab] = useState<Activity>('analysis')
  const [visited, setVisited] = useState<Partial<Record<Activity, boolean>>>({})
  const [picker, setPicker] = useState(false)
  const [page, setPage] = useState(0)
  const scopeButton = useRef<HTMLButtonElement>(null)
  const id = scope.length === 1 ? scope[0] : ''
  const key = scope.join(',')
  const go = (next: Activity) => {
    setTab(next)
    setVisited((v) => ({ ...v, [next]: true }))
  }
  const closePicker = () => {
    setPicker(false)
    scopeButton.current?.focus()
  }
  const applyScope = (ids: string[]) => {
    const sorted = [...new Set(ids)].sort()
    if (sorted.join(',') !== key) {
      setPage(0)
      setScope(sorted)
      setVisited({ [tab]: true })
    }
    closePicker()
  }
  const root = useQuery({
    queryKey: ['pi-portfolio'],
    queryFn: ({ signal }) => read<Session>('portfolio', signal),
    retry: false,
  })
  const choices = useQuery({
    queryKey: ['pi-session-choices'],
    queryFn: ({ signal }) =>
      read<Pick<Session, 'id' | 'title' | 'jd'>>('sessions', signal),
    enabled: root.isError,
    retry: false,
  })
  const options = root.data?.sessions ?? choices.data?.sessions ?? []
  const names = choiceNames(options)
  const namedOptions = options.map((s) => ({
    ...s,
    title: names.get(s.id) ?? s.title,
  }))
  const query = useQuery({
    queryKey: ['pi-group', scope],
    queryFn: ({ signal }) =>
      read<Session>(
        'portfolio?' + scope.map((k) => 'session_id=' + k).join('&'),
        signal,
      ),
    enabled: scope.length > 1,
    retry: false,
  })
  const detail = useQuery({
    queryKey: ['pi-session', id],
    queryFn: ({ signal }) => read<Detail>('sessions/' + id, signal),
    enabled: !!id,
    retry: false,
  })
  const active = id ? detail : scope.length ? query : root
  const data = active.data
  const session = detail.data?.sessions[0]
  const first = data?.sessions[0]
  const journalUnavailable =
    (active.error as { error?: { status?: number } } | null)?.error?.status ===
      503 &&
    getFormattedErrorMessage(active.error, '').includes('chưa được kích hoạt')
  const canPick = options.length > 0
  const refresh = () => {
    void active.refetch()
    if (scope.length) void root.refetch()
    if (root.isError) void choices.refetch()
  }
  const openPicker = () => {
    setPicker(true)
    scopeButton.current?.scrollIntoView({ block: 'nearest' })
  }
  const openSession = (sessionId: string) => {
    applyScope([sessionId])
    go('analysis')
  }
  useEffect(() => {
    const previous = document.title
    document.title = 'Phân tích quy trình | SmartRecruitment'
    return () => {
      document.title = previous
    }
  }, [])
  const scopeTitle = id
    ? names.get(id)
    : scope.length
      ? scope.length + ' phiên đã chọn'
      : 'Tất cả phiên tuyển dụng'
  const pageSize = 8
  const lastPage = Math.max(
    0,
    Math.ceil((data?.sessions.length ?? 0) / pageSize) - 1,
  )
  const visiblePage = Math.min(page, lastPage)
  const observedWait =
    first && (first.get_coverage.live_ordered > 0 || first.total === 0)
  const needScope = (max: number) => (
    <div className="pi-state">
      <h2>
        {scope.length ? 'Thu hẹp phạm vi phiên' : 'Chọn phiên muốn làm việc'}
      </h2>
      <p>Chọn từ 1 đến {max} phiên để điều tra cùng AI.</p>
      {canPick && (
        <button className="pi-primary" onClick={openPicker}>
          Chọn phiên
        </button>
      )}
    </div>
  )
  return (
    <main className="pi-page">
      <header className="pi-heading">
        <div>
          <h1>Phân tích quy trình tuyển dụng</h1>
          <p>
            Xem hồ sơ đang chờ ở đâu và điều tra dựa trên nhật ký tuyển dụng.
          </p>
        </div>
        <button onClick={refresh} disabled={active.isFetching}>
          <PiIcon name="refresh" />
          {active.isFetching ? 'Đang cập nhật…' : 'Làm mới dữ liệu'}
        </button>
      </header>
      <section className="pi-scope">
        <div className="pi-scope-row">
          <span className="pi-symbol">
            <PiIcon name="scope" />
          </span>
          <div className="pi-scope-name">
            <small>Phạm vi làm việc</small>
            <strong>{scopeTitle ?? 'Phiên đã chọn'}</strong>
          </div>
          <button
            ref={scopeButton}
            aria-expanded={picker}
            aria-controls="pi-picker"
            onClick={() => (picker ? closePicker() : openPicker())}
            disabled={!canPick}
          >
            Chọn phiên ▾
          </button>
          {data && (
            <small className="pi-asof">Dữ liệu lúc {stamp(data.as_of)}</small>
          )}
        </div>
        {choices.isError && (
          <p role="alert">
            Không tải được danh sách phiên.{' '}
            <button onClick={() => choices.refetch()}>Thử lại</button>
          </p>
        )}
        {picker && (
          <ScopePicker
            options={options}
            names={names}
            scope={scope}
            onApply={applyScope}
            onClose={closePicker}
          />
        )}
      </section>
      <nav
        className="pi-nav"
        role="tablist"
        aria-label="Công việc phân tích"
        onKeyDown={(e) => {
          const keys = Object.keys(activities) as Activity[]
          const index = keys.indexOf(tab)
          const to =
            e.key === 'ArrowRight'
              ? keys[(index + 1) % keys.length]
              : e.key === 'ArrowLeft'
                ? keys[(index + keys.length - 1) % keys.length]
                : e.key === 'Home'
                  ? keys[0]
                  : e.key === 'End'
                    ? keys[keys.length - 1]
                    : null
          if (to) {
            e.preventDefault()
            go(to)
            document.getElementById('pi-tab-' + to)?.focus()
          }
        }}
      >
        {(Object.entries(activities) as [Activity, string][]).map(
          ([k, name]) => (
            <button
              role="tab"
              key={k}
              id={'pi-tab-' + k}
              aria-selected={tab === k}
              aria-controls={'pi-view-' + k}
              tabIndex={tab === k ? 0 : -1}
              onClick={() => go(k)}
            >
              <PiIcon name={k} />
              {name}
            </button>
          ),
        )}
      </nav>
      <div
        className="pi-view"
        role="tabpanel"
        id="pi-view-analysis"
        aria-labelledby="pi-tab-analysis"
        hidden={tab !== 'analysis'}
      >
        {active.isPending ? (
          <div className="pi-state" role="status">
            Đang tổng hợp hành trình hồ sơ…
          </div>
        ) : active.isError ? (
          <div className="pi-state" role="alert">
            <span className="pi-symbol">
              <PiIcon name="analysis" />
            </span>
            <h2>
              {journalUnavailable
                ? 'Chưa bật theo dõi hành trình hồ sơ'
                : 'Không tải được phân tích'}
            </h2>
            <p>
              {journalUnavailable
                ? 'Khi nhật ký được kích hoạt, bạn sẽ thấy hồ sơ đang chờ ở bước nào.'
                : getFormattedErrorMessage(active.error)}
            </p>
            <button onClick={refresh}>Tải lại phân tích</button>
          </div>
        ) : data && first ? (
          <>
            <section className="pi-focus">
              <div>
                <span className="pi-focus-label">
                  <PiIcon name="analysis" />
                  {id
                    ? 'Hàng chờ của phiên'
                    : first.pressure_hours > 0
                      ? 'Phiên nên xem trước'
                      : 'Hành trình phiên'}
                </span>
                <h2>
                  {id
                    ? observedWait
                      ? first.waiting + ' hồ sơ đang chờ xử lý'
                      : 'Chưa đủ mốc để đo hàng chờ'
                    : (names.get(first.id) ?? first.title)}
                </h2>
                <p>
                  {!id &&
                    (observedWait
                      ? first.waiting + ' hồ sơ đang chờ theo nhật ký. '
                      : 'Chưa đủ lịch sử để đo hàng chờ. ')}
                  {first.bottlenecks.length
                    ? 'Cần xem bước ' +
                      first.bottlenecks
                        .map((b) => stageName(b.stage).toLowerCase())
                        .join(', ') +
                      '.'
                    : !id && first.pressure_hours > 0
                      ? 'Phiên có tổng thời gian chờ cao nhất trong phạm vi đã chọn.'
                      : first.get_coverage.ordered +
                        ' trên ' +
                        first.total +
                        ' hồ sơ có đủ mốc để xác định thứ tự.'}
                </p>
              </div>
              <button
                onClick={() => (id ? go('investigate') : openSession(first.id))}
              >
                {id ? 'Điều tra bằng AI' : 'Xem hành trình phiên'}{' '}
                <PiIcon name="arrow" />
              </button>
            </section>
            {id && session ? (
              <Explorer key={id} s={session} />
            ) : (
              <section className="pi-box">
                <h2>Các phiên cần theo dõi</h2>
                {Object.keys(data.common_bottlenecks).length > 0 && (
                  <div className="pi-common">
                    <span>Lọc theo điểm nghẽn</span>
                    {Object.entries(data.common_bottlenecks).map(
                      ([stage, ids]) => (
                        <button key={stage} onClick={() => applyScope(ids)}>
                          {stageName(stage)} · {ids.length} phiên
                        </button>
                      ),
                    )}
                  </div>
                )}
                <p>
                  Xếp theo tổng giờ chờ của những hồ sơ có đủ mốc để xác định
                  bước đang chờ.
                </p>
                <div className="pi-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Phiên tuyển dụng</th>
                        <th>Hồ sơ chờ</th>
                        <th>Tổng giờ chờ</th>
                        <th>Bước cần điều tra</th>
                        <th>Hồ sơ đủ mốc</th>
                        <th>So với cùng JD</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.sessions
                        .slice(
                          visiblePage * pageSize,
                          (visiblePage + 1) * pageSize,
                        )
                        .map((s) => (
                          <tr key={s.id}>
                            <td>
                              <button
                                className="pi-link"
                                onClick={() => applyScope([s.id])}
                              >
                                {s.title} ↗
                              </button>
                              <small>
                                {names.get(s.id)?.replace(s.title + ' · ', '')}{' '}
                                ·{' '}
                                {s.status === 'OPEN'
                                  ? 'Đang mở'
                                  : s.status === 'CLOSED'
                                    ? 'Đã đóng'
                                    : s.status}
                              </small>
                            </td>
                            <td>
                              {s.status === 'OPEN' &&
                              s.total !== 0 &&
                              !s.get_coverage.live_ordered
                                ? 'Thiếu lịch sử'
                                : s.waiting}
                            </td>
                            <td>
                              {s.get_coverage.live_ordered
                                ? fmt(s.pressure_hours)
                                : '—'}
                            </td>
                            <td>
                              {s.bottlenecks
                                .map((b) => stageName(b.stage))
                                .join(', ') || '—'}
                            </td>
                            <td>
                              {s.get_coverage.ordered}/{s.get_coverage.total}
                            </td>
                            <td>
                              {s.comparison.anomaly === null
                                ? 'Chưa đủ căn cứ'
                                : s.comparison.anomaly
                                  ? 'Có độ lệch'
                                  : 'Trong ngưỡng'}
                              {s.baseline && (
                                <small>
                                  Trung vị {fmt(s.baseline.median)} giờ ·{' '}
                                  {s.baseline.n} lượt ·{' '}
                                  {s.comparison.peers.length} phiên đối chiếu
                                </small>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {lastPage > 0 && (
                  <div className="pi-paging">
                    <span>
                      Phiên {visiblePage * pageSize + 1}–
                      {Math.min(
                        data.sessions.length,
                        (visiblePage + 1) * pageSize,
                      )}{' '}
                      trong {data.sessions.length}
                    </span>
                    <button
                      disabled={!visiblePage}
                      onClick={() => setPage(visiblePage - 1)}
                    >
                      Trước
                    </button>
                    <button
                      disabled={visiblePage === lastPage}
                      onClick={() => setPage(visiblePage + 1)}
                    >
                      Tiếp
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          <div className="pi-state">
            <h2>Chưa có phiên tuyển dụng</h2>
            <p>
              Các phiên sẽ xuất hiện ở đây sau khi được mở trong mục Quản lý
              phiên tuyển dụng.
            </p>
          </div>
        )}
      </div>
      <div
        className="pi-view"
        role="tabpanel"
        id="pi-view-investigate"
        aria-labelledby="pi-tab-investigate"
        hidden={tab !== 'investigate'}
      >
        {visited.investigate &&
          (journalUnavailable ? (
            <div className="pi-state">
              <h2>Điều tra cần nhật ký tuyển dụng</h2>
              <p>
                Hãy đề nghị quản trị viên kích hoạt nhật ký để AI có căn cứ kiểm
                tra.
              </p>
            </div>
          ) : !scope.length || scope.length > 12 ? (
            needScope(12)
          ) : (
            <InvestigationPanel
              key={key}
              ids={scope}
              initialStage={session?.bottlenecks[0]?.stage}
              focus={id || undefined}
              peers={
                id
                  ? namedOptions.filter(
                      (o) =>
                        o.id !== id &&
                        o.jd === options.find((s) => s.id === id)?.jd,
                    )
                  : []
              }
              openSession={openSession}
            />
          ))}
      </div>
    </main>
  )
}
