import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { processIntelligenceApi } from '@/infrastructure/services/processIntelligenceApi'
import { extractApiErrorMessage } from '@/shared/errors'
import { queryKeys } from '@/shared/queryKeys'
import { Distribution, MeasureBars } from './AllocationCharts'
import {
  criteria,
  number,
  rawCriteria,
  sessionReason,
  statusOf,
  type HandoffPlan,
  type Snapshot,
  type WorkReview,
  type Session,
} from './allocationModel'
import './resource-allocation.css'

const blockerLabels: Record<string, string> = {
  incomplete_session_data:
    'Phiên có hồ sơ chưa phân loại hoặc bản nhập chưa ghép được.',
  unresolved_outbound_email:
    'Phiên có email đang gửi hoặc chưa xác định được kết quả gửi.',
}
const mailLabels: Record<string, string> = {
  DRAFT: 'Nháp',
  QUEUED: 'Chờ gửi',
  SENDING: 'Đang gửi',
  FAILED: 'Gửi lỗi',
  UNKNOWN: 'Chưa rõ kết quả',
}
function ReviewWork({ review }: { review: WorkReview }) {
  return (
    <div className="ra-review">
      <h4>Việc cần bàn giao</h4>
      <ul>
        <li>
          <strong>{number(review.interviews)}</strong> hồ sơ chờ kết quả phỏng
          vấn
        </li>
        <li>
          <strong>{number(review.offers)}</strong> hồ sơ đang xử lý offer
        </li>
        {Object.entries(review.pending_mail).map(([status, count]) => (
          <li key={status}>
            <strong>{number(count)}</strong> email ·{' '}
            {mailLabels[status] ?? status}
          </li>
        ))}
        {!Object.keys(review.pending_mail).length && (
          <li>Không có email dở dang</li>
        )}
      </ul>
    </div>
  )
}

export default function ResourceAllocation({
  overview,
}: {
  overview: (risk: ReactNode) => ReactNode
}) {
  const client = useQueryClient()
  const [selection, setSelection] = useState<{
    sessionId: string
    hrId?: string
  }>()
  const [trigger, setTrigger] = useState<Session>()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [trigger?.id])
  const [reviewed, setReviewed] = useState<string>()
  const [receipt, setReceipt] = useState('')
  const [conflict, setConflict] = useState(false)
  const snapshot = useQuery({
    queryKey: queryKeys.operations.snapshot(),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getOperations<Snapshot>(signal),
    retry: false,
  })
  const plan = useQuery({
    queryKey: queryKeys.operations.handoff(selection?.sessionId ?? ''),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getHandoffPlan<HandoffPlan>(
        selection!.sessionId,
        signal,
      ),
    enabled: !!selection && !!snapshot.data?.allocation,
    staleTime: 0,
    retry: false,
  })
  const detail = plan.data
  const option = selection?.hrId
    ? detail?.choices.find((hr) => hr.id === selection.hrId)
    : detail?.choices[0]
  const mutation = useMutation({
    mutationFn: ({
      sessionId,
      hrId,
      version,
    }: {
      sessionId: string
      hrId: string
      version: string
    }) =>
      processIntelligenceApi.confirmHandoff(sessionId, {
        hr_id: hrId,
        version,
        reviewed: true,
      }),
    onSuccess: (_, { sessionId }) => {
      dialog.current?.close()
      setTrigger(undefined)
      setReceipt('Đã cập nhật HR phụ trách phiên tuyển dụng.')
      setSelection(undefined)
      setReviewed(undefined)
      void client.invalidateQueries({
        queryKey: queryKeys.operations.handoff(sessionId),
      })
      void client.invalidateQueries({
        queryKey: queryKeys.operations.snapshot(),
      })
      void client.invalidateQueries({ queryKey: ['hrm-dashboard-sessions'] })
      void client.invalidateQueries({ queryKey: ['recruitment-sessions'] })
      void client.invalidateQueries({ queryKey: queryKeys.sessions.options() })
    },
    onError: (error) => {
      setReviewed(undefined)
      if (statusOf(error) === 409) setConflict(true)
    },
  })

  const data = snapshot.data
  const analysis = data?.allocation
  const recommendations = [...(analysis?.recommendations ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3)
  const risks = data?.alerts.filter((row) => !!row.deadline) ?? []
  const activeRisk = risks.find(
    (r) => r.id === trigger?.id && r.assigned_hr_id === trigger?.assigned_hr_id,
  )
  const proposals =
    analysis?.status === 'review_transfer' && activeRisk
      ? recommendations.filter(
          (row) => row.source_hr_id === activeRisk.assigned_hr_id,
        )
      : []
  const valid = proposals.some(
    (row) =>
      row.session_id === selection?.sessionId && row.id === selection?.hrId,
  )
  const allowConfirm = !!(
    valid &&
    detail?.session.assigned_hr_id === trigger?.assigned_hr_id &&
    option?.suggested &&
    option.confirmable &&
    reviewed === option.version &&
    !plan.isFetching &&
    !plan.isError &&
    !conflict &&
    !mutation.isPending
  )

  function select(sessionId: string, hrId?: string) {
    setSelection(sessionId ? { sessionId, hrId } : undefined)
    setReviewed(undefined)
    setReceipt('')
    setConflict(false)
    mutation.reset()
    if (sessionId) {
      // Reopening an option must obtain a fresh confirmation token.
      void client.invalidateQueries({
        queryKey: queryKeys.operations.handoff(sessionId),
      })
    }
  }

  async function reloadPlan() {
    setReviewed(undefined)
    const [result, portfolio] = await Promise.all([
      plan.refetch(),
      snapshot.refetch(),
    ])
    if (result.isSuccess && portfolio.isSuccess) {
      setConflict(false)
      mutation.reset()
    }
  }

  const reload = () => {
    void snapshot.refetch()
  }
  const incomplete = !analysis || analysis.status === 'insufficient_data'
  const message = !data
    ? 'Đang tải dữ liệu điều phối…'
    : !analysis
      ? 'Chưa nhận được dữ liệu đánh giá điều phối.'
      : !data.sessions.length
        ? 'Chưa có phiên tuyển dụng đang hoạt động.'
        : incomplete
          ? 'Chưa đủ dữ liệu để xếp hạng phương án.'
          : !risks.length
            ? 'Không có phiên gặp rủi ro theo SLA.'
            : ''
  const errorBox = snapshot.isError && (
    <p role="alert">
      {extractApiErrorMessage(
        snapshot.error,
        'Không tải được dữ liệu điều phối.',
      )}{' '}
      <button onClick={reload}>Thử lại</button>
    </p>
  )
  if (!trigger || !data)
    return overview(
      <section
        className={
          'card riskcard ' +
          (snapshot.isError || !data || incomplete || !data.sessions.length
            ? 'neutral'
            : !risks.length
              ? 'clean'
              : '')
        }
        aria-live="polite"
      >
        <div className="riskhead">
          <span className="riskicon" aria-hidden>
            {risks.length
              ? '!'
              : data && !incomplete && !snapshot.isError
                ? '✓'
                : '·'}
          </span>
          <div>
            <h2>Phiên tuyển dụng cần chú ý</h2>
            <p className="muted">
              Rủi ro tiến độ và khả năng điều phối · Toàn bộ phiên đang mở
            </p>
          </div>
          <span className="count">
            {data && !snapshot.isError ? risks.length + ' phiên' : '—'}
          </span>
        </div>
        {receipt && <p role="status">{receipt}</p>}
        {errorBox || (
          <>
            {message && <p role="status">{message}</p>}
            {risks.map((r) => {
              const rec =
                analysis?.status === 'review_transfer'
                  ? recommendations.find(
                      (row) => row.source_hr_id === r.assigned_hr_id,
                    )
                  : undefined
              return (
                <div className="riskrow" key={r.id}>
                  <div>
                    <b>{r.title}</b>
                    <p className="muted">
                      {r.hr_name ?? 'Chưa gán HR'} · {sessionReason(r)}
                    </p>
                  </div>
                  <div>
                    <div className="row">
                      <span className="muted">Tiến độ tuyển</span>
                      <b>
                        {r.accepted}/{r.headcount}
                      </b>
                    </div>
                    <div className="track">
                      <i
                        style={{
                          width:
                            Math.min(
                              100,
                              (r.accepted / Math.max(1, r.headcount)) * 100,
                            ) + '%',
                          background:
                            r.deadline === 'overdue' ? '#e16685' : '#e8a03b',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <span className={'pill ' + (rec ? 'near' : 'other')}>
                      {incomplete
                        ? 'Chưa đánh giá được'
                        : rec
                          ? 'Có phương án điều phối'
                          : 'Giữ nguyên phân công'}
                    </span>
                    <p className="muted">Còn thiếu {r.missing} người</p>
                  </div>
                  {rec ? (
                    <button
                      className="riskcta"
                      onClick={() => {
                        select(rec.session_id, rec.id)
                        setTrigger(r)
                      }}
                    >
                      Xem đề xuất →
                    </button>
                  ) : (
                    <Link
                      className="session-link"
                      to="/recruitment-sessions/$sessionId"
                      params={{ sessionId: r.id }}
                    >
                      Xem chi tiết
                    </Link>
                  )}
                </div>
              )
            })}
          </>
        )}
      </section>,
    )
  const staff = data.staff.map((hr) => ({ ...hr, values: rawCriteria(hr) }))
  const maxSessions = Math.max(1, ...staff.map((hr) => hr.sessions))
  const current = detail?.session
  const sourceOk =
    valid &&
    current?.assigned_hr_id === trigger.assigned_hr_id &&
    option?.suggested
  const risk = activeRisk ?? trigger
  return (
    <main className="ws-page hr-allocation">
      <button
        className="back"
        disabled={mutation.isPending}
        onClick={() => {
          setTrigger(undefined)
          select('')
        }}
      >
        ← Trở về Tổng quan
      </button>
      <header className="allocation-heading">
        <h1>Điều phối nguồn lực tuyển dụng</h1>
        <button
          type="button"
          disabled={
            snapshot.isFetching || plan.isFetching || mutation.isPending
          }
          onClick={() => void reloadPlan()}
        >
          Làm mới
        </button>
      </header>
      {errorBox}
      <p className="allocation-context">
        <strong>{risk.title}</strong>
        <span>{risk.hr_name ?? 'Chưa gán HR'}</span>
        <span>
          {activeRisk ? sessionReason(activeRisk) : 'Cảnh báo đã thay đổi'}
        </span>
        <span>
          Đã tuyển {risk.accepted}/{risk.headcount}
        </span>
      </p>
      <section
        className="section workload-group"
        aria-label="So sánh khối lượng công việc giữa các HR"
      >
        <div className="card workload-summary">
          <div className="workload-spread">
            <h2>Chênh lệch điểm workload</h2>
            <strong>
              {number(analysis?.spread_before)} <small>điểm</small>
            </strong>
            <p>Giữa HR có điểm cao nhất và thấp nhất.</p>
          </div>
          <div className="workload-scores">
            <h2>Điểm workload theo HR</h2>
            <MeasureBars
              label="Điểm workload"
              baseline={100}
              rows={staff.map((hr) => ({
                id: hr.id,
                label: hr.fullname,
                value: hr.score,
                color: '#63d9ab',
              }))}
            />
            <p>Điểm tương đối trong nhóm HR.</p>
          </div>
        </div>
        <div className="grid allocation-charts">
          {criteria.map((criterion) => (
            <section
              className={`card criterion-panel metric-${criterion.key}`}
              key={criterion.key}
            >
              <header className="criterion-heading">
                <h2>{criterion.label}</h2>
                <small>
                  {analysis?.weights[criterion.key] != null
                    ? `Trọng số ${number(analysis.weights[criterion.key])}%`
                    : 'Chưa có trọng số'}
                </small>
              </header>
              {criterion.key === 'waiting_cvs' ? (
                incomplete ? (
                  <p>Chưa đủ dữ liệu hồ sơ.</p>
                ) : (
                  <Distribution
                    unit="CV đang chờ"
                    rows={staff.map((hr, i) => ({
                      label: hr.fullname,
                      value: hr.values.waiting_cvs,
                      color: criteria[i % criteria.length].color,
                    }))}
                  />
                )
              ) : criterion.key === 'sla_pressure' ? (
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>HR</th>
                        <th>Gần hạn</th>
                        <th>Quá hạn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map((hr) => (
                        <tr key={hr.id}>
                          <th scope="row">{hr.fullname}</th>
                          <td>
                            <span className={hr.near ? 'due-soon' : undefined}>
                              {number(hr.near)}
                            </span>
                          </td>
                          <td>
                            <span
                              className={hr.overdue ? 'past-due' : undefined}
                            >
                              {number(hr.overdue)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : criterion.key === 'sessions' ? (
                <div className="session-columns">
                  {staff.map((hr) => (
                    <div key={hr.id}>
                      <b>{number(hr.sessions)}</b>
                      <i
                        aria-hidden="true"
                        style={{ height: (56 * hr.sessions) / maxSessions }}
                      />
                      <span>{hr.fullname}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <p className="muted">Số người còn cần tuyển theo HR</p>
                  <MeasureBars
                    label={criterion.label}
                    rows={staff.map((hr) => ({
                      id: hr.id,
                      label: hr.fullname,
                      value: hr.missing,
                      color: criterion.color,
                    }))}
                  />
                </>
              )}
            </section>
          ))}
        </div>
      </section>
      <div className="grid bottom section">
        <section className="card">
          <h2>Phương án điều phối · Top 3</h2>
          <p className="muted">Xếp theo mức giảm chênh lệch toàn nhóm</p>
          {!proposals.length && (
            <p>{incomplete ? 'Chưa đủ dữ liệu.' : 'Giữ nguyên phân công.'}</p>
          )}
          {proposals.map((r) => {
            const item = data.sessions.find((s) => s.id === r.session_id)
            const active =
              r.id === selection?.hrId && r.session_id === selection.sessionId
            return (
              <button
                key={r.session_id + r.id}
                aria-pressed={active}
                className={'option ' + (active ? 'selected' : '')}
                disabled={mutation.isPending}
                onClick={() => select(r.session_id, r.id)}
              >
                <div className="row">
                  <span
                    className={r.rank === 1 ? 'rank priority-rank' : 'rank'}
                  >
                    Hạng {r.rank} ·{' '}
                    {r.rank === 1 ? 'Đề xuất ưu tiên' : 'Phương án thay thế'}
                  </span>
                  <span className="delta">
                    Giảm {number(r.improvement)} điểm
                  </span>
                </div>
                <h3>{item?.title ?? r.session_id}</h3>
                <p>
                  {item?.hr_name} → {r.name}
                </p>
              </button>
            )
          })}
        </section>
        <section className="card">
          <h2>Tác động trước – sau</h2>
          {!plan.isFetching && !plan.isError && !option && (
            <p>
              Phương án đã thay đổi. Chọn một đề xuất hiện có hoặc trở về Tổng
              quan.
            </p>
          )}
          {plan.isFetching && <p role="status">Đang tải phương án…</p>}
          {plan.isError ? (
            <p role="alert">
              {extractApiErrorMessage(plan.error, 'Không tải được phương án.')}{' '}
              <button onClick={() => void reloadPlan()}>
                Tải lại phương án
              </button>
            </p>
          ) : (
            detail &&
            option && (
              <>
                <p className="muted">
                  Phiên bàn giao · {detail.session.title} ·{' '}
                  {detail.session.hr_name} → {option.name}
                </p>
                <MeasureBars
                  label="Điểm workload trước và sau"
                  baseline={100}
                  rows={[
                    {
                      label:
                        (detail.session.hr_name ?? 'Bên giao') + ' · trước',
                      value: detail.source?.score ?? null,
                      color: '#a9b8cd',
                    },
                    {
                      label: (detail.session.hr_name ?? 'Bên giao') + ' · sau',
                      value: detail.after_source?.score ?? null,
                      color: '#18a994',
                    },
                    {
                      label: option.name + ' · trước',
                      value: option.before.score,
                      color: '#a9b8cd',
                    },
                    {
                      label: option.name + ' · sau',
                      value: option.after.score,
                      color: '#18a994',
                    },
                  ]}
                />
                <div className="summary">
                  <div>
                    Chênh lệch toàn nhóm
                    <strong>
                      {number(detail.spread_before)} →{' '}
                      {number(option.spread_after)}
                    </strong>
                  </div>
                  <div className="improve">
                    Mức cải thiện
                    <strong>{number(option.improvement)} điểm</strong>
                  </div>
                </div>
                {option.blockers.map((b) => (
                  <p key={b}>{blockerLabels[b] ?? b}</p>
                ))}
                {!sourceOk && <p>Phương án hiện không còn được đề xuất.</p>}
                <button
                  className="primary"
                  disabled={
                    !sourceOk ||
                    !option.confirmable ||
                    snapshot.isError ||
                    plan.isFetching
                  }
                  onClick={() => {
                    setReviewed(undefined)
                    dialog.current?.showModal()
                  }}
                >
                  Xem &amp; xác nhận bàn giao →
                </button>
              </>
            )
          )}
        </section>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="ra-confirm-title"
        onCancel={(e) => {
          if (mutation.isPending) e.preventDefault()
        }}
      >
        <h2 id="ra-confirm-title">Xác nhận bàn giao phiên</h2>
        {detail && option && (
          <>
            <p>
              {detail.session.title} · {detail.session.hr_name} → {option.name}
            </p>
            <ReviewWork review={option.review} />
            <label>
              <input
                type="checkbox"
                checked={reviewed === option.version}
                disabled={conflict || !sourceOk || mutation.isPending}
                onChange={(e) =>
                  setReviewed(e.target.checked ? option.version : undefined)
                }
              />{' '}
              Tôi đã rà soát công việc dở dang và đồng ý bàn giao.
            </label>
          </>
        )}
        {mutation.isError && (
          <p role="alert">
            {conflict
              ? 'Dữ liệu đã thay đổi. Tải lại phương án và rà soát lại.'
              : extractApiErrorMessage(
                  mutation.error,
                  'Không thể xác nhận bàn giao.',
                )}{' '}
            {conflict && (
              <button onClick={() => void reloadPlan()}>
                Tải lại phương án
              </button>
            )}
          </p>
        )}
        <div className="actions">
          <button
            disabled={mutation.isPending}
            onClick={() => dialog.current?.close()}
          >
            Giữ nguyên phân công
          </button>
          <button
            className="primary"
            disabled={!allowConfirm || snapshot.isError || snapshot.isFetching}
            onClick={() => {
              if (selection && option && allowConfirm)
                mutation.mutate({
                  sessionId: selection.sessionId,
                  hrId: option.id,
                  version: option.version,
                })
            }}
          >
            Xác nhận bàn giao
          </button>
        </div>
      </dialog>
    </main>
  )
}
