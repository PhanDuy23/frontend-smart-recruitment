// Trang điều phối nguồn lực tuyển dụng (cảnh báo hạn, đề xuất và xác nhận bàn giao phiên).
import { invalidateRecruitment } from '@/shared/recruitmentCache'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { processIntelligenceApi } from '@/infrastructure/services/processIntelligenceApi'
import { extractApiErrorMessage } from '@/shared/errors'
import { queryKeys } from '@/shared/queryKeys'
import { TransferComparison, QueueDetails } from './TransferComparison'
import { KpiGlyph } from '../dashboard/components/shared/KpiGlyph'
import { WorkloadOverview } from './AllocationCharts'
import { HandoffResult, verifyResult, type Receipt } from './HandoffResult'
import {
  deadlineLabel,
  number,
  queueCount,
  type Proposal,
  type Snapshot,
  statusOf,
  type WorkReview,
  type Session,
} from './allocationModel'
import './resource-allocation.css'

const ALLOCATION_PARAM = 'allocation'
const PROPOSAL_PARAM = 'proposal'
const RECEIVER_PARAM = 'to'

function readAllocationParams() {
  if (typeof window === 'undefined') {
    return { allocationId: undefined, proposalId: undefined, receiverId: undefined }
  }
  const params = new URLSearchParams(window.location.search)
  return {
    allocationId: params.get(ALLOCATION_PARAM) || undefined,
    proposalId: params.get(PROPOSAL_PARAM) || undefined,
    receiverId: params.get(RECEIVER_PARAM) || undefined,
  }
}

function writeAllocationParams(
  allocationId?: string,
  proposalId?: string,
  receiverId?: string,
  replace = true,
) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (allocationId) url.searchParams.set(ALLOCATION_PARAM, allocationId)
  else url.searchParams.delete(ALLOCATION_PARAM)
  if (allocationId && proposalId) {
    url.searchParams.set(PROPOSAL_PARAM, proposalId)
  } else {
    url.searchParams.delete(PROPOSAL_PARAM)
  }
  if (allocationId && receiverId) url.searchParams.set(RECEIVER_PARAM, receiverId)
  else url.searchParams.delete(RECEIVER_PARAM)
  if (url.search === window.location.search) return
  if (replace) {
    window.history.replaceState(window.history.state, '', url.toString())
  } else {
    window.history.pushState(window.history.state, '', url.toString())
  }
}

const handoffChanged =
  'Dữ liệu tuyển dụng đã thay đổi. Vui lòng cập nhật để xem phương án điều phối mới nhất.'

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
function Deadline({
  item,
  asOf,
}: {
  item: Pick<Session, 'deadline' | 'sla_due_at' | 'missing'>
  asOf: string
}) {
  return (
    <span className={'ra-tag ' + (item.deadline ?? '')}>
      <KpiGlyph kind="clock" />
      {deadlineLabel(item, asOf)}
    </span>
  )
}

function ReviewWork({
  review,
  session,
  selected,
  asOf,
}: {
  review: WorkReview
  session: Omit<Session, 'allocation_recommended'>
  selected: Proposal
  asOf: string
}) {
  // pending_mail is a sparse GROUP BY. A missing record is rejected by the API schema.
  const pending = Object.entries(review.pending_mail).filter(
    ([, count]) => count > 0,
  )
  const blocked =
    review.pending_mail.SENDING > 0 || review.pending_mail.UNKNOWN > 0
  return (
    <div className="ra-review">
      <div className="ra-line">
        <h3>{session.title}</h3>
        <Deadline item={session} asOf={asOf} />
      </div>
      <p className="ra-route">
        <b>{session.hr_name ?? 'Chưa rõ HR giao'}</b> → <b>{selected.name}</b>
      </p>
      <div className="ra-review-stat">
        <div>
          CV đang chờ<b>{number(queueCount(session))}</b>
        </div>
        <div>
          Còn thiếu<b>{number(session.missing)} người</b>
        </div>
        <div>
          Giảm dự kiến
          <b>
            {number(selected.improvement)} điểm
            {selected.explanation.improvement_percent != null &&
              ' (' + number(selected.explanation.improvement_percent) + '%)'}
          </b>
        </div>
      </div>
      <h4>Việc cần bàn giao</h4>
      <QueueDetails session={session} />
      <div className="ra-mail">
        <KpiGlyph kind="file" />
        <div>
          {pending.length === 0 ? (
            'Không có email cần rà soát.'
          ) : (
            <>
              <b>Email cần rà soát</b>
              {pending.map(([status, count]) => (
                <span key={status}>
                  {number(count)}{' '}
                  {mailLabels[status as keyof typeof mailLabels] ?? status}
                </span>
              ))}
              {blocked && (
                <p role="alert">{blockerLabels.unresolved_outbound_email}</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function ProposalCard({
  row,
  item,
  asOf,
  active,
  disabled,
  choose,
}: {
  row: Proposal
  item?: Session
  asOf: string
  active: boolean
  disabled: boolean
  choose: () => void
}) {
  const percent = row.explanation.improvement_percent
  return (
    <button
      className="option"
      aria-pressed={active}
      disabled={disabled}
      onClick={choose}
    >
      <span className="ra-line">
        <span className={'ra-tag ' + (row.rank === 1 ? 'priority-rank' : '')}>
          Hạng {row.rank} ·{' '}
          {row.rank === 1 ? 'Đề xuất ưu tiên' : 'Phương án thay thế'}
        </span>
        <span className="ra-check">{active && <KpiGlyph kind="check" />}</span>
      </span>
      <span className="ra-card-title">
        {item?.title ?? 'Chưa có tên phiên'}{' '}
        {item?.intake_code && <small>· {item.intake_code}</small>}
      </span>
      <span className="ra-route">
        {item?.hr_name ?? 'Chưa rõ HR giao'} → {row.name}
      </span>
      <span className="ra-meta">
        <span>{item ? number(queueCount(item)) : '—'} CV chờ</span>
        {item && <Deadline item={item} asOf={asOf} />}
      </span>
      <span className="ra-line ra-delta">
        <strong>Giảm {number(row.improvement)} điểm</strong>
        {percent != null && <b>{number(percent)}%</b>}
      </span>
    </button>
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
    hrId: string
  }>()
  const [trigger, setTrigger] = useState<Session>()
  const [urlAllocationId, setUrlAllocationId] = useState<string | undefined>(
    () => readAllocationParams().allocationId,
  )
  const dialog = useRef<HTMLDialogElement>(null)
  const reloadButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [trigger?.id])
  const [reviewed, setReviewed] = useState<string>()
  const [receipt, setReceipt] = useState<Receipt>()
  const [conflict, setConflict] = useState(false)
  useEffect(() => {
    // The conflict can appear below the fold in a scrollable review dialog.
    if (conflict) reloadButton.current?.focus()
  }, [conflict])
  const snapshot = useQuery({
    queryKey: queryKeys.operations.snapshot(),
    queryFn: ({ signal }) => processIntelligenceApi.getOperations(signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  })
  const plan = useQuery({
    queryKey: queryKeys.operations.handoff(selection?.sessionId ?? ''),
    queryFn: ({ signal, queryKey }) =>
      processIntelligenceApi.getHandoffPlan(queryKey[1], signal),
    enabled: !!selection && !!snapshot.data?.allocation,
    refetchOnWindowFocus: true,
    staleTime: 0,
    retry: false,
  })
  const mismatch =
    !!plan.data && plan.data.context_id !== snapshot.data?.context_id
  const detail =
    mismatch || plan.isError || snapshot.isError ? undefined : plan.data
  const option = selection?.hrId
    ? detail?.choices.find((hr) => hr.id === selection.hrId)
    : undefined
  const submitting = useRef(false)
  const mutation = useMutation({
    retry: false,
    onSettled: () => {
      submitting.current = false
    },
    mutationFn: ({
      sessionId,
      hrId,
      version,
    }: {
      sessionId: string
      hrId: string
      version: string
      receipt: string
      before: Snapshot
      proposal: Proposal
    }) =>
      processIntelligenceApi.confirmHandoff(sessionId, {
        hr_id: hrId,
        version,
        reviewed: true,
      }),
    onSuccess: (_, submitted) => {
      dialog.current?.close()
      setTrigger(undefined)
      setUrlAllocationId(undefined)
      writeAllocationParams(undefined, undefined, undefined, true)
      const notice = { message: submitted.receipt }
      setReceipt(notice)
      setSelection(undefined)
      setReviewed(undefined)
      // The closed dialog no longer needs a preview. Never reuse its confirmation token.
      client.removeQueries({ queryKey: ['session-handoff'] })
      const key = queryKeys.operations.snapshot()
      const count = client.getQueryState(key)?.dataUpdateCount
      void invalidateRecruitment(client, true).then(() => {
        const refreshed = client.getQueryState<Snapshot>(key)
        if (
          !refreshed?.data ||
          refreshed.status !== 'success' ||
          refreshed.dataUpdateCount === count ||
          refreshed.isInvalidated
        )
          return
        const result = verifyResult(
          submitted.before,
          refreshed.data,
          submitted.proposal,
        )
        if (result)
          setReceipt((current) =>
            current === notice ? { ...notice, result } : current,
          )
      })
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
    analysis?.status === 'review_transfer' ? recommendations : []
  useEffect(() => {
    const onPopState = () => {
      const next = readAllocationParams()
      setUrlAllocationId(next.allocationId)
      if (!next.allocationId) {
        setTrigger(undefined)
        setSelection(undefined)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  useEffect(() => {
    if (!urlAllocationId || trigger || !data) return
    const found = data.alerts.find(
      (r) => r.id === urlAllocationId && !!r.deadline,
    )
    if (!found || !proposals.length) {
      setUrlAllocationId(undefined)
      writeAllocationParams(undefined, undefined, undefined, true)
      return
    }
    const { proposalId, receiverId } = readAllocationParams()
    const matched =
      proposals.find(
        (p) => p.session_id === proposalId && p.id === receiverId,
      ) ??
      proposals.find((p) => p.source_hr_id === found.assigned_hr_id) ??
      proposals[0]
    setTrigger(found)
    setSelection({ sessionId: matched.session_id, hrId: matched.id })
  }, [urlAllocationId, trigger, data, proposals])
  const selected = proposals.find(
    (row) =>
      row.session_id === selection?.sessionId && row.id === selection?.hrId,
  )
  const valid =
    !!selected &&
    !!detail?.source &&
    !!detail.after_source &&
    detail.session.assigned_hr_id === selected.source_hr_id &&
    !!data?.sessions.some(
      (s) =>
        s.id === selected.session_id &&
        s.assigned_hr_id === selected.source_hr_id,
    ) &&
    data.staff.some((hr) => hr.id === selected.source_hr_id) &&
    data.staff.some((hr) => hr.id === selected.id)
  const outsideTop =
    activeRisk &&
    proposals.length > 0 &&
    !proposals.some((row) => row.source_hr_id === activeRisk.assigned_hr_id)
  useEffect(() => {
    if (mismatch || !valid) setReviewed(undefined)
  }, [mismatch, valid])
  const allowConfirm = !!(
    valid &&
    selected?.suggested &&
    selected.confirmable &&
    !mismatch &&
    option?.suggested &&
    option.confirmable &&
    reviewed === option.version &&
    !plan.isFetching &&
    !plan.isError &&
    !conflict &&
    !mutation.isPending
  )

  function select(sessionId: string, hrId: string, nextTriggerId?: string) {
    setSelection(sessionId ? { sessionId, hrId } : undefined)
    setReviewed(undefined)
    setReceipt(undefined)
    setConflict(false)
    mutation.reset()
    const activeAllocId = nextTriggerId ?? trigger?.id
    if (activeAllocId && sessionId) {
      writeAllocationParams(
        activeAllocId,
        sessionId,
        hrId,
        nextTriggerId ? false : true,
      )
    } else if (!activeAllocId) {
      writeAllocationParams(undefined, undefined, undefined, false)
    }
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
    if (portfolio.isSuccess) {
      const rows = portfolio.data.allocation.recommendations
      if (
        !rows.some(
          (r) =>
            r.id === selection?.hrId && r.session_id === selection?.sessionId,
        )
      ) {
        dialog.current?.close()
        if (rows.length) select(rows[0].session_id, rows[0].id)
        else {
          setTrigger(undefined)
          setUrlAllocationId(undefined)
          writeAllocationParams(undefined, undefined, undefined, true)
          select('', '')
        }
      }
      if (result.isSuccess) {
        setConflict(false)
        mutation.reset()
      }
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
        : data.staff.length < 2
          ? 'Cần ít nhất hai HR hợp lệ để điều phối.'
          : incomplete
            ? 'Chưa đủ dữ liệu để xếp hạng phương án.'
            : !risks.length
              ? 'Không có phiên gặp rủi ro theo SLA.'
              : !proposals.length
                ? 'Chưa có phương án chuyển giao hợp lệ giúp giảm chênh lệch toàn nhóm.'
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
  if (urlAllocationId && !trigger && !snapshot.isError && !data) {
    return (
      <main className="ws-page hr-allocation">
        <p role="status">Đang tải dữ liệu điều phối…</p>
      </main>
    )
  }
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
          <div>
            <h2>Phiên tuyển dụng cần chú ý</h2>
            <p className="muted">
              Toàn bộ phiên đang mở
              {data && !snapshot.isError && (
                <>
                  {' '}
                  · Cập nhật{' '}
                  {new Date(data.as_of).toLocaleString('vi-VN', {
                    timeZone: 'Asia/Ho_Chi_Minh',
                  })}
                </>
              )}
            </p>
          </div>
          <span className="count">
            {data && !snapshot.isError ? risks.length + ' phiên' : '—'}
          </span>
        </div>
        {receipt && (
          <div className="ra-receipt" role="status">
            <KpiGlyph kind="check" />
            {receipt.message}
          </div>
        )}
        {receipt?.result && <HandoffResult result={receipt.result} />}
        {errorBox || (
          <>
            {message && <p role="status">{message}</p>}
            {incomplete &&
              data?.staff
                .filter((hr) => hr.unknown || hr.unmatched)
                .map((hr) => (
                  <p key={hr.id}>
                    {hr.fullname} · {hr.unknown} hồ sơ chưa rõ bước ·{' '}
                    {hr.unmatched} bản nhập chưa ghép được.
                  </p>
                ))}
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
                      {r.hr_name ?? 'Chưa gán HR'}
                      {r.needs_hr && ' · Chưa có HR hợp lệ'}
                    </p>
                  </div>
                  <div className="ra-progress">
                    <div className="row">
                      <b>
                        {r.accepted}/{r.headcount} đã tuyển
                      </b>
                      <span>Thiếu {r.missing} người</span>
                    </div>
                    <div className="track">
                      <i
                        style={{
                          width:
                            Math.min(100, (r.accepted / r.headcount) * 100) +
                            '%',
                        }}
                      />
                    </div>
                  </div>
                  <Deadline item={r} asOf={data?.as_of ?? ''} />
                  <span className={'ra-tag ' + (rec ? 'available' : '')}>
                    {incomplete
                      ? 'Chưa đánh giá được'
                      : rec
                        ? 'Có đề xuất'
                        : proposals.length
                          ? 'Ngoài Top 3'
                          : data && data.staff.length < 2
                            ? 'Chưa đủ HR'
                            : 'Giữ nguyên phân công'}
                  </span>
                  {proposals.length ? (
                    <button
                      className={rec ? 'riskcta primary' : 'riskcta'}
                      onClick={() => {
                        const target = rec ?? proposals[0]
                        setUrlAllocationId(r.id)
                        setTrigger(r)
                        select(target.session_id, target.id, r.id)
                      }}
                    >
                      {rec ? 'Xem đề xuất →' : 'Xem Top 3 toàn nhóm →'}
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
  const sourceOk =
    valid &&
    option?.suggested &&
    selected?.suggested &&
    selected.confirmable &&
    !mismatch
  const planConflict = plan.isError && statusOf(plan.error) === 409
  const blockers = option?.blockers.map((key) => (
    <p role="alert" className="ra-alert" key={key}>
      {blockerLabels[key] ?? key}
    </p>
  ))
  const staleNotice =
    planConflict || mismatch || (!!selection && !selected) ? (
      <div className="ra-alert" role="alert">
        <KpiGlyph kind="clock" />
        <div>
          {handoffChanged}
          <button
            disabled={
              snapshot.isFetching || plan.isFetching || mutation.isPending
            }
            onClick={() => void reloadPlan()}
          >
            {planConflict ? 'Tải lại phương án' : 'Cập nhật dữ liệu'}
          </button>
        </div>
      </div>
    ) : null
  const risk = activeRisk ?? trigger
  return (
    <main className="ws-page hr-allocation">
      <header className="allocation-heading">
        <h1>Điều phối nguồn lực tuyển dụng</h1>
        <div className="allocation-actions">
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => {
              setTrigger(undefined)
              setUrlAllocationId(undefined)
              setSelection(undefined)
              setReviewed(undefined)
              setReceipt(undefined)
              setConflict(false)
              mutation.reset()
              writeAllocationParams(undefined, undefined, undefined, false)
            }}
          >
            ← Quay lại
          </button>
          <button
            type="button"
            disabled={
              snapshot.isFetching || plan.isFetching || mutation.isPending
            }
            onClick={() => void reloadPlan()}
          >
            Làm mới
          </button>
        </div>
      </header>
      {errorBox}
      <div className="allocation-context">
        <span className="ra-kicker">Phiên cảnh báo</span>
        <strong>{risk.title}</strong>
        <span>{risk.hr_name ?? 'Chưa gán HR'}</span>
        <span>
          Đã tuyển {risk.accepted}/{risk.headcount}
        </span>
        {activeRisk ? (
          <Deadline item={activeRisk} asOf={data.as_of} />
        ) : (
          <span>Cảnh báo đã thay đổi</span>
        )}
      </div>
      {outsideTop && (
        <p role="status">
          {activeRisk.needs_hr
            ? 'Phiên cảnh báo chưa có HR hợp lệ.'
            : 'Chưa có phương án dành cho HR này trong 3 đề xuất ưu tiên toàn nhóm.'}{' '}
          Bạn đang xem các lựa chọn của cả nhóm.
        </p>
      )}
      <WorkloadOverview snapshot={data} selected={selected} />
      <section className="ra-options">
        <div className="ra-line">
          <h2>Top 3 phương án toàn nhóm</h2>
          <span className="ra-caption">
            {proposals.length}/{number(analysis?.eligible_count)} phương án hợp
            lệ · Chọn để so sánh
          </span>
        </div>
        {!proposals.length && <p>{message}</p>}
        <div className="ra-cards">
          {proposals.map((r) => (
            <ProposalCard
              key={r.session_id + r.id}
              row={r}
              item={data.sessions.find((s) => s.id === r.session_id)}
              asOf={data.as_of}
              active={selected === r}
              disabled={mutation.isPending}
              choose={() => select(r.session_id, r.id)}
            />
          ))}
        </div>
      </section>
      <section className="ra-panel ra-analysis">
        {staleNotice}
        {!staleNotice &&
          !plan.isFetching &&
          !plan.isError &&
          (!valid || !option) && (
            <p>Chọn một phương án trong danh sách hiện tại.</p>
          )}
        {(plan.isFetching || snapshot.isFetching) && (
          <p role="status">Đang tải phương án…</p>
        )}
        {plan.isError && !staleNotice ? (
          <p role="alert">
            {extractApiErrorMessage(plan.error, 'Không tải được phương án.')}{' '}
            <button
              disabled={plan.isFetching || snapshot.isFetching}
              onClick={() => void reloadPlan()}
            >
              Tải lại phương án
            </button>
          </p>
        ) : (
          detail &&
          selected &&
          valid &&
          !plan.isFetching &&
          !snapshot.isFetching &&
          option && (
            <>
              {sourceOk && option.confirmable && (
                <TransferComparison
                  key={selected.session_id + selected.id}
                  snapshot={data}
                  selected={selected}
                  risk={activeRisk}
                />
              )}
              {blockers}
              {!sourceOk && <p>Phương án hiện không còn được đề xuất.</p>}
              <div className="ra-action">
                <span>
                  <b>{detail.session.title}</b> · {detail.session.hr_name} →{' '}
                  {option.name}
                </span>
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
              </div>
            </>
          )
        )}
      </section>
      <dialog
        ref={dialog}
        aria-labelledby="ra-confirm-title"
        onCancel={(e) => {
          if (mutation.isPending) e.preventDefault()
        }}
      >
        <h2 id="ra-confirm-title">Xác nhận bàn giao phiên</h2>
        <div className="ra-modal-body">
          {staleNotice}
          {(snapshot.isError || (plan.isError && !staleNotice)) && (
            <p role="alert">
              Không thể kiểm tra dữ liệu. Hãy đóng và tải lại phương án.
            </p>
          )}
          {valid && detail && option && selected && (
            <>
              {blockers}
              <ReviewWork
                review={option.review}
                session={detail.session}
                selected={selected}
                asOf={data.as_of}
              />
              <label>
                <input
                  type="checkbox"
                  checked={reviewed === option.version}
                  disabled={
                    conflict ||
                    !sourceOk ||
                    mutation.isPending ||
                    plan.isFetching ||
                    snapshot.isFetching
                  }
                  onChange={(e) =>
                    setReviewed(e.target.checked ? option.version : undefined)
                  }
                />{' '}
                Tôi đã rà soát công việc dở dang và đồng ý bàn giao.
              </label>
            </>
          )}
          {mutation.isError && !staleNotice && (
            <div role="alert" className="ra-alert">
              <KpiGlyph kind="clock" />
              <div>
                {conflict
                  ? handoffChanged
                  : extractApiErrorMessage(
                      mutation.error,
                      'Không thể xác nhận bàn giao.',
                    )}
                {conflict && (
                  <button
                    ref={reloadButton}
                    disabled={plan.isFetching || snapshot.isFetching}
                    onClick={() => void reloadPlan()}
                  >
                    Tải lại phương án
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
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
              if (
                selection &&
                option &&
                detail &&
                allowConfirm &&
                selected &&
                !submitting.current
              ) {
                submitting.current = true
                mutation.mutate({
                  before: data,
                  proposal: selected,
                  sessionId: selection.sessionId,
                  hrId: option.id,
                  version: option.version,
                  receipt: `Đã bàn giao phiên ${detail.session.title} từ ${detail.session.hr_name ?? data.staff.find((hr) => hr.id === detail.session.assigned_hr_id)?.fullname ?? 'HR bàn giao'} sang ${option.name}.`,
                })
              }
            }}
          >
            Xác nhận bàn giao
          </button>
        </div>
      </dialog>
    </main>
  )
}
