// Component hiển thị kết quả xác minh sau khi bàn giao phiên cho HR khác.
import {
  criteria,
  number,
  rawCriteria,
  type Snapshot,
  type Proposal,
} from './allocationModel'

const labels = {
  sessions: 'Chênh lệch số phiên',
  waiting_cvs: 'Chênh lệch CV chờ',
  sla_pressure: 'Số phiên chịu áp lực SLA lớn nhất trên một HR',
  missing: 'Chênh lệch nhân sự còn thiếu',
}

export function verifyResult(
  before: Snapshot,
  after: Snapshot,
  plan: Proposal,
) {
  const transferred = after.sessions.find((s) => s.id === plan.session_id)
  if (
    !transferred ||
    transferred.assigned_hr_id !== plan.id ||
    transferred.needs_hr ||
    before.context_id === after.context_id ||
    !before.sessions.some(
      (s) => s.id === plan.session_id && s.assigned_hr_id === plan.source_hr_id,
    ) ||
    !before.staff.some((h) => h.id === plan.source_hr_id) ||
    !before.staff.some((h) => h.id === plan.id) ||
    after.allocation.status === 'insufficient_data' ||
    before.staff.length !== after.staff.length
  )
    return

  const actual = new Map(after.staff.map((h) => [h.id, rawCriteria(h)]))
  if (
    actual.size !== before.staff.length ||
    before.staff.some((h) => !actual.has(h.id)) ||
    [...before.staff, ...after.staff].some((h) => h.unknown || h.unmatched)
  )
    return

  // Only reuse fixed-bound scores when all inputs to the backend scoring function match.
  const matches = before.staff.every((h) => {
    const expected =
      h.id === plan.source_hr_id
        ? plan.explanation.source_after
        : rawCriteria(h.id === plan.id ? plan.after : h)
    return criteria.every(
      ({ key }) =>
        expected[key] === actual.get(h.id)?.[key] &&
        before.allocation.weights[key] === after.allocation.weights[key],
    )
  })
  const rows = criteria.map(({ key }) => {
    const values = [...actual.values()].map((row) => row[key])
    const high = Math.max(...values)
    return {
      key,
      label: labels[key],
      from: plan.explanation.group_before[key],
      to: key === 'sla_pressure' ? high : high - Math.min(...values),
    }
  })
  const spread = before.allocation.spread_before
  const scores =
    matches &&
    spread != null &&
    plan.spread_after != null &&
    plan.improvement != null
      ? {
          from: spread,
          to: plan.spread_after,
          gain: plan.improvement,
          percent: plan.explanation.improvement_percent,
        }
      : undefined
  return { rows, scores }
}

export type Receipt = {
  message: string
  result?: ReturnType<typeof verifyResult>
}

export function HandoffResult({
  result,
}: {
  result: NonNullable<Receipt['result']>
}) {
  const { rows, scores } = result
  return (
    <details className="ra-result" open>
      <summary>Kết quả bàn giao</summary>
      {scores ? (
        <div className="ra-result-stats">
          <div>
            Chênh lệch workload
            <strong>
              {number(scores.from)} → {number(scores.to)} điểm
            </strong>
          </div>
          <div>
            Mức cải thiện
            <strong>
              {number(scores.gain)} điểm
              {scores.percent != null && ' (' + number(scores.percent) + '%)'}
            </strong>
          </div>
        </div>
      ) : (
        <p>
          Dữ liệu tải lại khác phương án đã đánh giá. Chỉ hiển thị các chỉ số
          thực tế của nhóm.
        </p>
      )}
      <table aria-label="So sánh trước và sau bàn giao">
        <thead>
          <tr>
            <th scope="col">Chỉ số toàn nhóm</th>
            <th scope="col">Trước</th>
            <th scope="col">Sau</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{number(row.from)}</td>
              <td>{number(row.to)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {scores && (
        <p>
          Kết quả trước và sau được so sánh trên cùng mốc chuẩn hóa tại thời
          điểm đánh giá. Điểm workload tương đối hiện tại được tính lại theo dữ
          liệu mới.
        </p>
      )}
    </details>
  )
}
