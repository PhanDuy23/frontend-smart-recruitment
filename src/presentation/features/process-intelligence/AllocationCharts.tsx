import { number } from './allocationModel'
export function MeasureBars({
  label,
  rows,
  baseline = 1,
}: {
  label: string
  rows: Array<{
    id?: string
    label: string
    value: number | null
    color: string
  }>
  baseline?: number
}) {
  const low = Math.min(0, ...rows.map(({ value }) => value ?? 0))
  const high = Math.max(baseline, ...rows.map(({ value }) => value ?? 0))
  const position = (value: number) => ((value - low) / (high - low)) * 100

  return (
    <div className="ra-measures" role="group" aria-label={label}>
      {rows.map((row) => (
        <div className="ra-measure" key={row.id ?? row.label}>
          <span>{row.label}</span>
          <div className="ra-track" aria-hidden="true">
            {low < 0 && (
              <i className="ra-zero" style={{ left: `${position(0)}%` }} />
            )}
            {row.value != null && (
              <i
                className="ra-fill"
                style={{
                  left: `${position(Math.min(0, row.value))}%`,
                  width: `${Math.abs(position(row.value) - position(0))}%`,
                  backgroundColor: row.color,
                }}
              />
            )}
          </div>
          <strong>{number(row.value)}</strong>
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
