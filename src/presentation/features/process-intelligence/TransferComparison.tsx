// Component so sánh chi tiết điểm tải trước/sau và điều kiện bàn giao của một phương án.
import { KpiGlyph } from '../dashboard/components/shared/KpiGlyph'
import { GroupedScores } from './AllocationCharts'
import {
  criteria,
  number,
  queueCount,
  rawCriteria,
  type Snapshot,
  type Session,
} from './allocationModel'

type Proposal = Snapshot['allocation']['recommendations'][number]
const stages = [
  ['intake', 'Tiếp nhận'],
  ['screen', 'Sàng lọc'],
  ['schedule', 'Xếp lịch'],
  ['interview', 'Kết quả phỏng vấn'],
  ['offer', 'Chuẩn bị Offer'],
  ['reply', 'Phản hồi Offer'],
] as const
const tieLabels = {
  overdue: 'số phiên quá hạn của bên nhận sau chuyển',
  sla_pressure: 'số phiên chịu áp lực của bên nhận sau chuyển',
  interviews: 'số hồ sơ chờ kết quả phỏng vấn',
  offers: 'số hồ sơ đang xử lý Offer',
  mail: 'số email cần theo dõi',
  waiting_cvs: 'số CV chờ của bên nhận sau chuyển',
  sessions: 'số phiên của bên nhận sau chuyển',
  session_id: 'mã định danh phiên',
  target_hr_id: 'mã định danh HR nhận',
}
const groupLabels = {
  sessions: 'Chênh lệch số phiên',
  waiting_cvs: 'Chênh lệch CV chờ',
  sla_pressure: 'Áp lực lớn nhất trên một HR',
  missing: 'Chênh lệch số người còn thiếu',
}

export function QueueDetails({
  session,
}: {
  session: Pick<Session, 'queues' | 'unknown' | 'unmatched'>
}) {
  return (
    <>
      <dl className="ra-queues">
        {stages.map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{session.queues[key]}</dd>
          </div>
        ))}
      </dl>
      {(session.unknown > 0 || session.unmatched > 0) && (
        <p>
          {session.unknown} hồ sơ chưa rõ bước · {session.unmatched} bản nhập
          chưa ghép được.
        </p>
      )}
    </>
  )
}

export function TransferComparison({
  snapshot,
  selected,
  risk,
}: {
  snapshot: Snapshot
  selected: Proposal
  risk?: Session
}) {
  // Use a single GET /operations for all bars, criteria and explanation.
  // The separate preview supplies only the review and confirmation token.
  const session = snapshot.sessions.find((s) => s.id === selected.session_id)
  const source = snapshot.staff.find((hr) => hr.id === selected.source_hr_id)
  if (!source || !session) return <p>Thiếu dữ liệu phiên hoặc HR giao.</p>
  const { explanation: e, rank } = selected
  const t = snapshot.allocation.thresholds
  const from = rawCriteria(source),
    left = e.source_after,
    to = rawCriteria(selected.before),
    received = rawCriteria(selected.after)
  const owner = session.hr_name ?? source.fullname
  const total = queueCount(session)
  const worse = criteria.filter(
    ({ key }) => e.group_after[key] > e.group_before[key],
  )
  const eligible = selected.suggested && selected.confirmable
  const rules = [
    ['Điểm HR bàn giao', number(source.score), '≥ ' + number(t.source_score)],
    [
      'Điểm HR tiếp nhận',
      number(selected.before.score),
      '≤ ' + number(t.receiver_score),
    ],
    ['Chênh lệch điểm hai HR', number(e.score_gap), '≥ ' + number(t.score_gap)],
    [
      'Phiên chịu áp lực SLA của HR nhận sau bàn giao',
      number(received.sla_pressure),
      '≤ ' + number(e.pressure_limit),
    ],
  ]
  return (
    <div className="ra-impact">
      <section className="ra-comparison">
        <div className="ra-line">
          <h2>Tác động trước – sau</h2>
          <span>
            Hạng {rank} · <b>{session.title}</b> · {owner} → {selected.name}
          </span>
        </div>
        <div className="ra-summary">
          <div>
            <span>Chênh lệch hiện tại</span>
            <strong>
              {number(snapshot.allocation.spread_before)} <small>điểm</small>
            </strong>
          </div>
          <span aria-hidden="true">→</span>
          <div>
            <span>Dự kiến sau điều phối</span>
            <strong>
              {number(selected.spread_after)} <small>điểm</small>
            </strong>
          </div>
          <div className="ra-gain">
            <span>Mức giảm dự kiến (ΔB)</span>
            <strong>
              {number(selected.improvement)} <small>điểm</small>
              <small className="ra-tag available">
                {e.improvement_percent == null
                  ? 'Tỷ lệ không xác định'
                  : number(e.improvement_percent) + '%'}
              </small>
            </strong>
          </div>
        </div>
        <GroupedScores staff={snapshot.staff} selected={selected} />
        <p className="ra-caption">
          Kết quả dự kiến được tính trên cùng mốc chuẩn hóa tại thời điểm đánh
          giá.
        </p>
        {!!worse.length && (
          <div className="ra-alert" role="note">
            <KpiGlyph kind="clock" />
            <div>
              <b>Chỉ số cần cân nhắc</b>
              {worse.map(({ key }) => (
                <p key={key}>
                  {groupLabels[key]} tăng từ {e.group_before[key]} lên{' '}
                  {e.group_after[key]}.
                </p>
              ))}
            </div>
          </div>
        )}
      </section>
      <section className="ra-explanation">
        <h2>Vì sao chọn phương án này?</h2>
        {risk && session.id !== risk.id && (
          <p className="ra-reason">
            {risk.assigned_hr_id === selected.source_hr_id ? (
              <>
                Chuyển phiên này giúp giảm khối lượng cho {owner}, người vẫn phụ
                trách phiên cảnh báo {risk.title}.
              </>
            ) : (
              <>
                Phương án của {owner} thuộc Top 3 toàn nhóm và không chuyển
                phiên cảnh báo {risk.title}.
              </>
            )}
          </p>
        )}
        <div className="ra-reasons">
          <div>
            <h3>Khối lượng bên giao</h3>
            <p>
              {owner} phụ trách {from.sessions} phiên với {from.waiting_cvs} CV
              chờ và {from.sla_pressure} phiên chịu áp lực SLA.
            </p>
          </div>
          <div>
            <h3>Phiên được chuyển</h3>
            <p>
              {session.title} có{' '}
              {total == null ? 'số CV chờ chưa xác định' : `${total} CV chờ`}.
              Sau bàn giao, {owner} còn phụ trách {left.sessions} phiên.
            </p>
          </div>
          <div>
            <h3>Khả năng tiếp nhận</h3>
            <p>
              {selected.name} có {to.waiting_cvs} CV chờ. Sau khi nhận, số phiên
              chịu áp lực SLA là {received.sla_pressure}, trong giới hạn{' '}
              {e.pressure_limit} phiên.
            </p>
          </div>
          <div>
            <h3>Tác động toàn nhóm</h3>
            <p>
              Chênh lệch điểm workload dự kiến giảm{' '}
              {number(selected.improvement)} điểm, còn{' '}
              {number(selected.spread_after)} điểm.
            </p>
          </div>
        </div>
      </section>
      <details className="ra-details">
        <summary>Chi tiết căn cứ tính toán</summary>
        <div className="ra-proof">
          <section>
            <h3>Điều kiện điều phối</h3>
            <p>
              Cần đạt các ngưỡng điểm và giới hạn SLA. Trong bốn chênh lệch dữ
              liệu gốc bên dưới, chỉ cần đạt ít nhất một điều kiện.
            </p>
            <div className="ra-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>Điều kiện</th>
                    <th>Thực tế</th>
                    <th>Ngưỡng</th>
                    <th>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Only eligible ranked transfers have an explanation. Don't compare rounded scores. */}
                  {rules.map(([label, value, limit]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td>{value}</td>
                      <td>{limit}</td>
                      <td className={eligible && value !== '—' ? 'ra-met' : ''}>
                        {eligible && value !== '—' ? 'Đạt' : 'Chưa xác định'}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <th colSpan={4}>
                      Chênh lệch dữ liệu gốc · Bên giao trừ bên nhận
                    </th>
                  </tr>
                  {criteria.map(({ key, label }) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      <td>{number(e.raw_gaps[key])}</td>
                      <td>≥ {number(t.raw_gap[key])}</td>
                      <td className={e.met.includes(key) ? 'ra-met' : ''}>
                        {e.met.includes(key) ? 'Đạt' : 'Chưa đạt'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h3>Đóng góp của từng tiêu chí</h3>
            <p>
              Điểm của {owner} giảm {number(e.source_reduction)} điểm. Mức giảm
              chênh lệch toàn nhóm còn phụ thuộc vào điểm của các HR khác.
            </p>
            <div className="ra-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>Tiêu chí</th>
                    <th>{owner} · giao</th>
                    <th>{selected.name} · nhận</th>
                    <th>Điểm giảm bên giao</th>
                  </tr>
                </thead>
                <tbody>
                  {criteria.map(({ key, label }) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      <td>
                        {from[key]} → {left[key]}
                      </td>
                      <td>
                        {to[key]} → {received[key]}
                      </td>
                      <td>{number(e.contributions[key])}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Điểm workload</th>
                    <td>
                      {number(source.score)} →{' '}
                      {number(selected.source_after_score)}
                    </td>
                    <td>
                      {number(selected.before.score)} →{' '}
                      {number(selected.after.score)}
                    </td>
                    <td>{number(e.source_reduction)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="ra-caption">
              Tổng số CV chờ được giữ nguyên. Điểm thành phần được làm tròn
              riêng khi hiển thị.
            </p>
            <h3>Căn cứ xếp hạng</h3>
            <p>
              {rank === 1
                ? 'Phương án có mức giảm chênh lệch lớn nhất trong nhóm hợp lệ.'
                : 'Phương án thay thế hạng ' +
                  rank +
                  ' theo mức giảm chênh lệch.'}{' '}
              Hệ thống xếp hạng trước khi làm tròn.
            </p>
            {e.ties.map((tie) => (
              <p key={tie.rank}>
                Cùng mức giảm với hạng {tie.rank}. Hạng{' '}
                {Math.min(rank, tie.rank)} đứng trước do{' '}
                {tieLabels[tie.criterion]} nhỏ hơn.
              </p>
            ))}
          </section>
          <section>
            <h3>Thay đổi của toàn nhóm</h3>
            <div className="ra-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>Chỉ số</th>
                    <th>Trước</th>
                    <th>Sau</th>
                    <th>Biến động</th>
                  </tr>
                </thead>
                <tbody>
                  {criteria.map(({ key }) => {
                    const before = e.group_before[key],
                      after = e.group_after[key]
                    return (
                      <tr key={key}>
                        <th scope="row">{groupLabels[key]}</th>
                        <td>{before}</td>
                        <td>{after}</td>
                        <td
                          className={
                            after > before
                              ? 'ra-worse'
                              : after < before
                                ? 'ra-met'
                                : ''
                          }
                        >
                          {after > before
                            ? 'Tăng'
                            : after < before
                              ? 'Giảm'
                              : 'Giữ nguyên'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h3>Hồ sơ chờ bàn giao theo công đoạn</h3>
            <QueueDetails session={session} />
          </section>
        </div>
      </details>
    </div>
  )
}
