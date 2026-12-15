import { useRef, useState } from 'react'

export type Stats = {
  n: number
  median: number
  p90: number
  iqr: number
  mad: number
}
export type Node = { name: string; count: number; evidence: [string, number][] }
export type Stage = {
  stage: string
  open_age: Stats | null
  completed_wait: Stats | null
  bottleneck: boolean | null
  open_evidence: [string, number, number][]
}
export type Edge = {
  source: string
  target: string
  frequency: number
  cases: number
  wait_hours: Stats
  evidence: [string, number, number, number][]
}
export type Session = {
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
export type Detail = Session & {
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
export type Result<T> = {
  sessions: T[]
  as_of: string
  common_bottlenecks: Record<string, string[]>
}

export const stageName = (s: string) =>
  ({ review: 'Tiếp nhận', screen: 'Sàng lọc', schedule: 'Ghi nhận lịch' })[s] ??
  s

export const labels: Record<string, string> = {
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

export const label = (k: string) => labels[k] ?? k
export const fmt = (n: number) =>
  n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
export const stamp = (s: string) => new Date(s).toLocaleString('vi-VN')

export function Explorer({ s }: { s: Detail }) {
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
