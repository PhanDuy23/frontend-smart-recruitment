import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getFormattedErrorMessage } from '@/application/dto/response/ErrorResponse'
import { processIntelligenceApi } from '@/infrastructure/services/processIntelligenceApi'
import { queryKeys } from '@/shared/queryKeys'

const objectives = {
  coordination: 'Điểm nghẽn này có cần xem xét bàn giao phiên?',
  queue: 'Hồ sơ đang chờ ở đâu?',
  benchmark: 'Phiên nào tiếp nhận chậm hơn?',
  variants: 'Hồ sơ đi lại hoặc bỏ qua bước nào?',
  coverage: 'Lịch sử hồ sơ có đủ để kết luận?',
}
const stages = {
  review: 'Tiếp nhận',
  screen: 'Sàng lọc',
  schedule: 'Ghi nhận lịch',
}
const tools = {
  inspect_hr_workload: 'Đối chiếu phân công và công việc dở dang',
  get_improvement_history: 'Kiểm tra kế hoạch cùng JD đã đánh giá',
  simulate_scenario: 'So sánh kịch bản mô phỏng',
  optimize_resources: 'Tối ưu khung phỏng vấn',
  get_coverage: 'Kiểm tra độ phủ',
  inspect_flow: 'Kiểm tra lượng vào, ra và hàng chờ',
  inspect_variants: 'Kiểm tra biến thể hành trình',
  compare_sessions: 'Đối chiếu phiên cùng JD',
}
const statuses: Record<string, string> = {
  running: 'Đang điều tra',
  completed: 'Hoàn tất',
  partial: 'Có kết quả từng phần',
  insufficient_data: 'Chưa đủ dữ liệu',
  failed: 'Lượt điều tra gặp lỗi',
  cancelled: 'Đã dừng',
  supported: 'Có bằng chứng ủng hộ',
  contradicted: 'Bị bác bỏ',
  inconclusive: 'Chưa thể kết luận',
}
type Objective = keyof typeof objectives
type Stage = keyof typeof stages
const objectiveLabel = (objective: string) =>
  objective === 'scenario'
    ? 'Đánh giá phương án mô phỏng (lịch sử)'
    : (objectives[objective as Objective] ?? 'Lượt điều tra đã lưu')
type Request = { objective: string; stage: Stage; session_ids: string[] }
type Stats = { n: number; median: number; p90: number }
type Evidence = {
  evidence_ref: string
  tool: keyof typeof tools
  session: string
  stage: Stage | null
  coverage: {
    total: number
    observed: number
    ordered: number
    ambiguous: number
  }
  metrics: {
    eligible_alternatives?: number
    suggested_alternatives?: number
    unclassified?: number
    queue_count?: number | null
    queue_at_least_48h?: number | null
    queue_age_hours?: Stats | null
    completed_wait_hours?: Stats | null
    peer_count?: number
    baseline?: Stats | null
    difference_hours?: number | null
    rework_cases?: number
    deviations?: number
    paired_delta_finished?: { median: number } | null
    portfolio_deltas?: { session: string; finished: { median: number } }[]
    series?: {
      opening: number
      days: { from: string; in: number; out: number; balance: number }[]
    } | null
  }
  sources: {
    session_id: string
    title: string
    matched_events: number
    events: {
      event_id: number
      occurred_at: string
      activity: string
      cv_id: string
      source_table: string
      source_id: string
    }[]
  }[]
  limitations: string[]
}
type Run = {
  status: string
  request: Request
  result: {
    as_of?: string
    watermark?: number
    interrupted?: boolean
    access_revoked?: boolean
    cancel_requested?: boolean
    scope?: { alias: string; id: string; title: string }[]
    steps?: {
      tool: keyof typeof tools
      status: string
      turn: number
      evidence_ref?: string
    }[]
    evidence?: Record<string, Evidence>
    findings?: {
      title: string
      status: string
      session: string
      evidence_ref: string
      counter_refs: string[]
    }[]
    actions?: { code: string; label: string }[]
    limitations?: string[]
    model_calls?: number
  }
}
type Recent = { run_id: string; created_at: string; request: Request }
const stamp = (date: string) =>
  new Date(date).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
const number = (value?: number | null) =>
  value == null
    ? 'Chưa đủ dữ liệu'
    : value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

function EvidenceDetails({
  item,
  openSession,
}: {
  item: Evidence
  openSession: (id: string) => void
}) {
  const data = item.metrics
  return (
    <details className="pi-evidence" id={'pi-evidence-' + item.evidence_ref}>
      <summary>
        {item.evidence_ref} · {tools[item.tool]} · {item.session}
        {item.stage && ' · ' + stages[item.stage]}
      </summary>
      <p>
        {item.coverage.observed}/{item.coverage.total} hồ sơ có mốc ·{' '}
        {item.coverage.ambiguous} hồ sơ trùng giờ
      </p>
      {item.tool === 'inspect_hr_workload' && (
        <p>
          Snapshot phân công phiên · {number(data.eligible_alternatives)} HR
          khác hợp lệ · {number(data.suggested_alternatives)} phương án theo
          tiêu chí cân bằng · {number(data.unclassified)} hồ sơ hoặc mã chưa xác
          định.
        </p>
      )}
      {item.tool === 'inspect_flow' && (
        <>
          <dl className="pi-evidence-values">
            <div>
              <dt>Hàng chờ hiện hành</dt>
              <dd>
                {number(data.queue_count)}
                {data.queue_age_hours &&
                  ' · trung vị ' + number(data.queue_age_hours.median) + ' giờ'}
              </dd>
            </div>
            <div>
              <dt>Thời gian đã qua bước</dt>
              <dd>
                {data.completed_wait_hours
                  ? number(data.completed_wait_hours.median) +
                    ' giờ trung vị · ' +
                    data.completed_wait_hours.n +
                    ' lượt'
                  : 'Chưa đủ dữ liệu'}
              </dd>
            </div>
          </dl>
          {data.series ? (
            <details>
              <summary>Luồng hồ sơ quan sát được trong 14 ngày</summary>
              <p>Tồn đầu kỳ {data.series.opening}</p>
              <div className="pi-table">
                <table>
                  <thead>
                    <tr>
                      <th>Ngày bắt đầu</th>
                      <th>Vào</th>
                      <th>Ra</th>
                      <th>Tồn cuối</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.series.days.map((day) => (
                      <tr key={day.from}>
                        <td>{stamp(day.from)}</td>
                        <td>{day.in}</td>
                        <td>{day.out}</td>
                        <td>{day.balance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : (
            <p>Chưa có đủ lịch sử để dựng chuỗi vào, ra và tồn.</p>
          )}
        </>
      )}
      {item.tool === 'compare_sessions' && (
        <p>
          {number(data.peer_count)} phiên đối chiếu · Trung vị tiếp nhận{' '}
          {number(data.baseline?.median)}
          {data.baseline && ' giờ trên ' + data.baseline.n + ' lượt'} · Chênh
          lệch {number(data.difference_hours)}
          {data.difference_hours != null && ' giờ'}
        </p>
      )}
      {item.tool === 'inspect_variants' && (
        <p>
          {number(data.rework_cases)} hồ sơ sàng lọc lại ·{' '}
          {number(data.deviations)} mốc cần đối soát
        </p>
      )}
      {item.limitations.map((note) => (
        <p key={note}>{note}</p>
      ))}
      {(item.tool === 'simulate_scenario' ||
        item.tool === 'optimize_resources') && (
        <div>
          <p>
            Chênh lệch trung vị hồ sơ hoàn thành{' '}
            {number(data.paired_delta_finished?.median)}.
          </p>
          {data.portfolio_deltas?.map((row) => (
            <p key={row.session}>
              {row.session} · {number(row.finished.median)} hồ sơ
            </p>
          ))}
        </div>
      )}
      {item.sources.map((source) => (
        <details key={source.session_id}>
          <summary>
            {source.title} · {source.events.length}/{source.matched_events} mốc
            nguồn hiển thị
          </summary>
          <button type="button" onClick={() => openSession(source.session_id)}>
            Mở phân tích phiên
          </button>
          {source.events.map((event) => (
            <p key={event.event_id}>
              {stamp(event.occurred_at)} · {event.activity} · hồ sơ{' '}
              {event.cv_id.slice(0, 8)} · nhật ký #{event.event_id} ·{' '}
              {event.source_table}/{event.source_id}
            </p>
          ))}
        </details>
      ))}
    </details>
  )
}

export default function InvestigationPanel({
  ids,
  openSession,
  focus,
  peers,
  initialStage,
  coordination = false,
  reviewHandoff,
}: {
  ids: string[]
  openSession: (id: string) => void
  focus?: string
  peers: { id: string; title: string }[]
  coordination?: boolean
  reviewHandoff?: () => void
  initialStage?: string
}) {
  const [objective, setObjective] = useState<Objective>(
    coordination ? 'coordination' : 'queue',
  )
  const [stage, setStage] = useState<Stage>(
    initialStage && Object.hasOwn(stages, initialStage)
      ? (initialStage as Stage)
      : 'review',
  )
  const [runId, setRunId] = useState('')
  const [peerIds, setPeerIds] = useState<string[]>(() =>
    coordination
      ? peers.slice(0, Math.max(0, 12 - ids.length)).map((p) => p.id)
      : [],
  )
  const scoped = [
    ...ids,
    ...peerIds.filter((id) => peers.some((peer) => peer.id === id)),
  ]
  const requestedIds = scoped
  const request = useQuery({
    queryKey: queryKeys.processIntelligence.investigation(runId),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getInvestigation<Run>('/' + runId, signal),
    enabled: !!runId,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.status === 'running' ? 1500 : false,
  })
  const history = useQuery({
    queryKey: queryKeys.processIntelligence.investigationHistory(),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getInvestigation<Recent[]>('', signal),
    retry: false,
  })
  const start = useMutation({
    mutationFn: async (id: string) =>
      processIntelligenceApi.startInvestigation({
        run_id: id,
        objective,
        stage,
        session_ids: requestedIds,
        focus_session_id: focus,
      }),
    onSuccess: (_, id) => {
      setRunId(id)
      void history.refetch()
    },
    onError: (err) => {
      toast.error(
        getFormattedErrorMessage(err, 'Không thể bắt đầu lượt điều tra.'),
      )
    },
  })
  const cancel = useMutation({
    mutationFn: async () => processIntelligenceApi.cancelInvestigation(runId),
    onSuccess: () => {
      void request.refetch()
    },
    onError: (err) => {
      toast.error(
        getFormattedErrorMessage(err, 'Không thể dừng lượt điều tra.'),
      )
    },
  })
  const run = request.data
  const result = run?.result
  const running = run?.status === 'running'
  const matchingHistory = history.data?.filter(
    (entry) =>
      Array.isArray(entry.request?.session_ids) &&
      entry.request.session_ids.length === requestedIds.length &&
      requestedIds.every((id) => entry.request.session_ids.includes(id)),
  )
  const evidence = result?.evidence ?? {}
  function revealEvidence(ref: string) {
    const detail = document.getElementById(
      'pi-evidence-' + ref,
    ) as HTMLDetailsElement | null
    if (detail) {
      detail.open = true
      detail.querySelector('summary')?.focus()
      detail.scrollIntoView({ block: 'nearest' })
    }
  }
  return (
    <section
      className="pi-box pi-investigation"
      aria-label="Điều tra quy trình bằng AI"
    >
      <header>
        <div>
          <h2>Bạn muốn tìm hiểu vấn đề gì?</h2>
          <p>
            AI kiểm tra lịch sử các phiên đã chọn và dẫn lại bằng chứng cho từng
            nhận định.
          </p>
        </div>
      </header>
      {peers.length > 0 && (
        <details>
          <summary>
            Phiên cùng JD để đối chứng ({scoped.length - ids.length})
          </summary>
          <div className="pi-filter">
            {peers.map((peer) => (
              <label key={peer.id}>
                <input
                  type="checkbox"
                  checked={peerIds.includes(peer.id)}
                  disabled={
                    running ||
                    (!peerIds.includes(peer.id) && scoped.length >= 12)
                  }
                  onChange={(e) =>
                    setPeerIds((values) =>
                      e.target.checked
                        ? [...values, peer.id]
                        : values.filter((id) => id !== peer.id),
                    )
                  }
                />{' '}
                {peer.title}
              </label>
            ))}
          </div>
        </details>
      )}
      <div className="pi-investigation-controls">
        <label>
          Câu hỏi điều tra
          <select
            disabled={running || start.isPending}
            value={objective}
            onChange={(e) => setObjective(e.target.value as Objective)}
          >
            {Object.entries(objectives)
              .filter(([key]) => (key === 'coordination') === coordination)
              .map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Công đoạn
          <select
            disabled={running || start.isPending}
            value={stage}
            onChange={(e) => setStage(e.target.value as Stage)}
          >
            {Object.entries(stages).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="pi-primary"
          disabled={
            !requestedIds.length ||
            requestedIds.length > 12 ||
            start.isPending ||
            running ||
            request.isLoading
          }
          onClick={() => start.mutate(crypto.randomUUID())}
        >
          {running ? 'Đang điều tra…' : 'Bắt đầu điều tra'}
        </button>
        {running && (
          <button
            type="button"
            disabled={cancel.isPending || result?.cancel_requested}
            onClick={() => cancel.mutate()}
          >
            Dừng
          </button>
        )}
      </div>
      {(!ids.length || ids.length > 12) && (
        <p>Chọn từ 1 đến 12 phiên trong bộ lọc để bắt đầu.</p>
      )}
      {history.isError && (
        <p role="alert">
          {getFormattedErrorMessage(
            history.error,
            'Không tải được lịch sử điều tra.',
          )}{' '}
          <button onClick={() => history.refetch()}>Thử lại</button>
        </p>
      )}
      {!!matchingHistory?.length && (
        <label>
          Lượt đã lưu{' '}
          <select
            disabled={running || start.isPending}
            value={runId}
            onChange={(e) => {
              start.reset()
              cancel.reset()
              setRunId(e.target.value)
            }}
          >
            <option value="">Chọn lượt điều tra</option>
            {matchingHistory.map((entry) => (
              <option key={entry.run_id} value={entry.run_id}>
                {stamp(entry.created_at)} ·{' '}
                {objectiveLabel(entry.request.objective)}
              </option>
            ))}
          </select>
        </label>
      )}
      {request.isError && (
        <p role="alert">
          {getFormattedErrorMessage(
            request.error,
            'Không thể tải lượt điều tra.',
          )}
        </p>
      )}
      {(start.isPending || request.isLoading) && (
        <p role="status">Đang gửi yêu cầu…</p>
      )}
      {reviewHandoff && run && !running && (
        <div className="ro-actions">
          <p>
            HR Manager có thể giữ nguyên phân công hoặc kiểm tra chi phí bàn
            giao.
          </p>
          <button onClick={reviewHandoff}>Xem phương án điều phối</button>
        </div>
      )}
      {run && (
        <div className="pi-investigation-result">
          {coordination &&
            !!result?.steps?.some((step) => step.status === 'executed') && (
              <div className="ro-card ro-ai-tools">
                <strong>✧ Nhật ký điều tra AI</strong>
                <div className="ro-legend">
                  {result.steps
                    .filter((step) => step.status === 'executed')
                    .map((step, index) => (
                      <span key={index}>
                        {step.evidence_ref} · {tools[step.tool]}
                      </span>
                    ))}
                </div>
              </div>
            )}
          <h3>
            {objectiveLabel(run.request.objective)} ·{' '}
            {stages[run.request.stage]}
          </h3>
          <p role="status">
            {result?.cancel_requested && running
              ? 'Đang dừng'
              : statuses[run.status]}
            {result?.as_of && ' · Chốt ' + stamp(result.as_of)}
          </p>
          {!!result?.scope?.length && (
            <p>
              {result.scope
                .map((row) => row.alias + ' · ' + row.title)
                .join('  /  ')}
            </p>
          )}
          {!!result?.findings?.length && (
            <div>
              <h3>Kết luận kiểm chứng được</h3>
              {result.findings.map((finding, index) => (
                <div
                  key={index}
                  className="pi-finding"
                  data-status={finding.status}
                >
                  <small>{statuses[finding.status] ?? finding.status}</small>
                  <strong>
                    {result.scope?.find((s) => s.alias === finding.session)
                      ?.title ?? finding.session}{' '}
                    · {finding.title}
                  </strong>
                  <div className="pi-citations">
                    {[finding.evidence_ref, ...(finding.counter_refs ?? [])]
                      .filter((ref) => evidence[ref])
                      .map((ref, i) => (
                        <button
                          key={ref}
                          className="pi-link"
                          onClick={() => revealEvidence(ref)}
                        >
                          {i === 0 ? 'Xem căn cứ' : 'Xem đối chiếu'} {ref} ↓
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!!result?.actions?.length && (
            <div>
              <h3>Đề xuất cải tiến</h3>
              <ul>
                {result.actions.map((action) => (
                  <li key={action.code}>{action.label}</li>
                ))}
              </ul>
            </div>
          )}
          {Object.keys(evidence).length > 0 && (
            <div>
              <h3>Bằng chứng và đối chiếu</h3>
              {Object.values(evidence).map((item) => (
                <EvidenceDetails
                  key={item.evidence_ref}
                  item={item}
                  openSession={openSession}
                />
              ))}
            </div>
          )}
          {result?.limitations?.map((message) => (
            <p key={message}>{message}</p>
          ))}
          {!!result?.steps?.length && (
            <details>
              <summary>
                Phép kiểm tra đã thực hiện (
                {
                  result.steps.filter((step) => step.status === 'executed')
                    .length
                }
                )
              </summary>
              <ol>
                {result.steps.map((step, index) => (
                  <li key={index}>
                    Lượt {step.turn} ·{' '}
                    {tools[step.tool] ?? 'Yêu cầu ngoài danh mục'} ·{' '}
                    {step.evidence_ref ?? 'Bị từ chối'}
                  </li>
                ))}
              </ol>
            </details>
          )}
          {result?.interrupted && (
            <p>
              Tiến trình đã hết hạn. Các phép kiểm tra đã lưu vẫn có thể xem.
            </p>
          )}
          {result?.access_revoked && (
            <p>Lượt đã dừng vì tài khoản mất quyền điều tra.</p>
          )}
        </div>
      )}
    </section>
  )
}
