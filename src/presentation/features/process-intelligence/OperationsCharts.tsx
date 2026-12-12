export const palette = [
  '#4389ed',
  '#8265ce',
  '#098f83',
  '#c17a19',
  '#d55073',
  '#3887a7',
]

export function StageLegend({ labels }: { labels: string[] }) {
  return (
    <div className="ro-legend">
      {labels.map((label, i) => (
        <span key={label}>
          <i style={{ background: palette[i] }} />
          {label}
        </span>
      ))}
    </div>
  )
}

export function SessionDonut({
  count,
  counts,
}: {
  count: number
  counts: [string, number | null, string][]
}) {
  let start = 0
  const segments = counts.flatMap(([, value, color]) => {
    if (!value || !count) return []
    const end = start + (value / count) * 100
    const segment = `${color} ${start}% ${end}%`
    start = end
    return [segment]
  })
  return (
    <section className="ro-card">
      <div className="ro-chart-head">
        <h2>Tình trạng phiên</h2>
        <small>Danh mục</small>
      </div>
      <div className="ro-donut-wrap">
        <div
          className="ro-donut"
          style={{
            background: segments.length
              ? `conic-gradient(${segments.join(',')})`
              : '#e8edf5',
          }}
        >
          <div>
            <b>{count}</b>
            <small>Phiên mở</small>
          </div>
        </div>
        <div className="ro-legend ro-status-legend">
          {counts.map(([label, value, color]) => (
            <span key={label}>
              <i style={{ background: color }} />
              {label} · <b>{value ?? '—'}</b>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

export function StageColumns({
  labels,
  values,
}: {
  labels: string[]
  values: number[]
}) {
  const max = Math.max(1, ...values)
  return (
    <section className="ro-card">
      <div className="ro-chart-head">
        <h2>Hồ sơ chờ theo công đoạn</h2>
        <small>{values.reduce((a, b) => a + b, 0)} CV đã rõ bước</small>
      </div>
      <div className="ro-columns">
        {labels.map((label, i) => (
          <div key={label}>
            <b>{values[i]}</b>
            <i
              style={{
                height: (values[i] / max) * 102,
                background: `linear-gradient(0deg,${palette[i]},${palette[i]}99)`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="ro-column-labels">
        {labels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </section>
  )
}

export function Bars({ rows }: { rows: [string, number | null, string][] }) {
  const max = Math.max(1, ...rows.map(([, value]) => value ?? 0))
  return (
    <div className="ro-compare">
      {rows.map(([label, value, color]) => (
        <div key={label}>
          <span>{label}</span>
          <div>
            <i
              style={{
                width: ((value ?? 0) / max) * 100 + '%',
                background: color,
              }}
            />
          </div>
          <b>{value == null ? '—' : Number(value.toFixed(1))}</b>
        </div>
      ))}
    </div>
  )
}

export function WorkloadBars({
  labels,
  rows,
}: {
  labels: string[]
  rows: { id: string; name: string; values: number[]; detail: string }[]
}) {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  const max = Math.max(1, ...rows.map((row) => sum(row.values)))
  if (!rows.length) return <p className="ro-empty">Chưa có HR hợp lệ.</p>
  return (
    <>
      {rows.map((row) => (
        <div className="ro-hrbar" key={row.id}>
          <div>
            <strong>{row.name}</strong>
            <strong>{sum(row.values)} CV</strong>
          </div>
          <div className="ro-stack">
            {row.values.map((n, i) => (
              <i
                key={labels[i]}
                title={labels[i] + ' · ' + n}
                style={{ width: (n / max) * 100 + '%', background: palette[i] }}
              />
            ))}
          </div>
          <small>{row.detail}</small>
        </div>
      ))}
    </>
  )
}
