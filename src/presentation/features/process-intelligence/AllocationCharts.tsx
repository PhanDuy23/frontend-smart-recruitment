import { KpiGlyph } from '../dashboard/components/shared/KpiGlyph'
import {
  criteria,
  number,
  rawCriteria,
  type Proposal,
  type Snapshot,
} from './allocationModel'

type Person = Snapshot['staff'][number]

function PersonLabel({ hr, selected }: { hr: Person; selected?: Proposal }) {
  const role =
    selected?.source_hr_id === hr.id
      ? 'Giao'
      : selected?.id === hr.id
        ? 'Nhận'
        : null
  return (
    <div className="ra-person">
      <b>{hr.fullname}</b>
      {role && (
        <span className={role === 'Giao' ? 'sender' : 'receiver'}>{role}</span>
      )}
    </div>
  )
}

function track(value: number | null, high: number, low = 0) {
  const position = (v: number) => ((v - low) / (high - low)) * 100
  return (
    <span className="ra-track" aria-hidden="true">
      {low < 0 && <i className="ra-zero" style={{ left: position(0) + '%' }} />}
      {value != null && (
        <i
          className="ra-fill"
          style={{
            left: position(Math.min(0, value)) + '%',
            width: Math.abs(position(value) - position(0)) + '%',
          }}
        />
      )}
    </span>
  )
}

export function WorkloadOverview({
  snapshot,
  selected,
}: {
  snapshot: Snapshot
  selected?: Proposal
}) {
  const { staff, allocation } = snapshot
  const rows = staff
    .map((hr) => ({ ...hr, values: rawCriteria(hr) }))
    .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity))
  const scored = rows.filter((hr) => hr.score != null)
  const highest = scored[0]?.score,
    lowest = scored.at(-1)?.score
  const extremeLabel = (value: number) => {
    const names = scored
      .filter((hr) => hr.score === value)
      .map((hr) => hr.fullname)
    return (
      <strong title={names.join(', ')}>
        {names.length > 1 ? `${names.length} HR đồng điểm` : names[0]} ·{' '}
        {number(value)}
      </strong>
    )
  }
  const glyphs = {
    sessions: 'briefcase',
    waiting_cvs: 'file',
    sla_pressure: 'clock',
    missing: 'users',
  } as const
  const maxima = criteria.map(({ key }) =>
    Math.max(1, ...rows.map((r) => r.values[key])),
  )
  return (
    <section
      className="ra-panel workload-group"
      aria-label="So sánh khối lượng công việc giữa các HR"
    >
      <header className="ra-overview-head">
        <div>
          <div className="ra-overview-title">
            <h2>Chênh lệch workload toàn nhóm</h2>
            <details className="ra-score-help">
              <summary aria-label="Giải thích điểm workload tương đối">
                ?
              </summary>
              <p>
                Điểm số phản ánh tương quan khối lượng công việc giữa các HR,
                không phải tỷ lệ sử dụng công suất lao động. Điểm 0 không đồng
                nghĩa với không có công việc.
              </p>
            </details>
          </div>
          <div className="ra-spread">
            {number(allocation.spread_before)} <small>điểm</small>
          </div>
        </div>
        {highest != null &&
          lowest != null &&
          (highest === lowest ? (
            <div>
              <span>Toàn nhóm</span>
              {extremeLabel(highest)}
            </div>
          ) : (
            <>
              {(
                [
                  [highest, 'Cao nhất'],
                  [lowest, 'Thấp nhất'],
                ] as const
              ).map(([score, label]) => (
                <div key={label}>
                  <span>{label}</span>
                  {extremeLabel(score)}
                </div>
              ))}
            </>
          ))}
      </header>
      <p className="ra-swipe">Cuộn ngang để so sánh bốn tiêu chí →</p>
      <div
        className="ra-scroll"
        tabIndex={0}
        aria-label="Điểm và bốn tiêu chí workload"
      >
        <table className="ra-workload">
          <thead>
            <tr>
              <th scope="col">HR phụ trách</th>
              <th scope="col">Điểm workload tương đối</th>
              {criteria.map((c) => (
                <th key={c.key} scope="col">
                  <span className="ra-weight">
                    <KpiGlyph kind={glyphs[c.key]} />
                    {number(allocation.weights[c.key])}%
                  </span>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((hr) => (
              <tr
                key={hr.id}
                className={
                  hr.id === selected?.source_hr_id
                    ? 'ra-giver'
                    : hr.id === selected?.id
                      ? 'ra-taker'
                      : ''
                }
              >
                <th scope="row">
                  <PersonLabel hr={hr} selected={selected} />
                </th>
                <td>
                  <div className="ra-score">
                    {track(hr.score, 100)}
                    <b>{number(hr.score)}</b>
                  </div>
                </td>
                {criteria.map(({ key }, index) => {
                  const value =
                    key === 'waiting_cvs' && (hr.unknown || hr.unmatched)
                      ? null
                      : hr.values[key]
                  return (
                    <td key={key}>
                      {key === 'sla_pressure' ? (
                        <span className="ra-pressure">
                          <b>{hr.values[key]}</b>
                          {!!hr.near && (
                            <span className="ra-tag near">
                              {hr.near} gần hạn
                            </span>
                          )}
                          {!!hr.overdue && (
                            <span className="ra-tag overdue">
                              {hr.overdue} quá hạn
                            </span>
                          )}
                        </span>
                      ) : (
                        <div className="ra-raw">
                          {number(value)}
                          {track(value, maxima[index])}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function GroupedScores({
  staff,
  selected,
}: {
  staff: Person[]
  selected: Proposal
}) {
  const order = (hr: Person) =>
    hr.id === selected.source_hr_id ? 0 : hr.id === selected.id ? 1 : 2
  const rows = staff
    .map((hr) => ({
      hr,
      before: hr.score,
      after:
        hr.id === selected.source_hr_id
          ? selected.source_after_score
          : hr.id === selected.id
            ? selected.after.score
            : hr.score,
    }))
    .sort((a, b) => order(a.hr) - order(b.hr))
  const values = rows.flatMap((r) => [r.before ?? 0, r.after ?? 0])
  const low = Math.min(0, ...values),
    high = Math.max(100, ...values)
  return (
    <div
      className="ra-chart"
      role="group"
      aria-label="Điểm workload tương đối trước và sau"
    >
      <div className="ra-line">
        <h3>Điểm workload tương đối theo HR</h3>
        <div className="ra-legend">
          <span>Trước</span>
          <span>Sau</span>
        </div>
      </div>
      {rows.map(({ hr, before, after }) => (
        <div key={hr.id} className="ra-group">
          <PersonLabel hr={hr} selected={selected} />
          <div>
            <div className="ra-bar">
              <span className="sr-only">Trước</span>
              {track(before, high, low)}
              <b>{number(before)}</b>
            </div>
            <div className="ra-bar">
              <span className="sr-only">Sau</span>
              {track(after, high, low)}
              <b>{number(after)}</b>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function Distribution({
  rows,
  unit,
}: {
  rows: Array<{ label: string; color: string; value: number }>
  unit: string
}) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  let end = 0
  const stops = rows.map((row) => {
    const start = end
    end += (row.value / Math.max(total, 1)) * 100
    return row.color + ' ' + start + '% ' + end + '%'
  })
  return (
    <div className="donutwrap">
      <div
        className="donut"
        style={{
          background: total
            ? 'conic-gradient(' + stops.join(',') + ')'
            : '#edf2f7',
        }}
      >
        <div>
          <b>{number(total)}</b>
          <small>{unit}</small>
        </div>
      </div>
      <div className="donutlegend">
        {rows.map((row, i) => (
          <div className="row" key={i}>
            <span>
              <i className="dot" style={{ background: row.color }} />
              {row.label}
            </span>
            <b>{number(row.value)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
