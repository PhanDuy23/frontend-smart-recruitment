export const palette = [
  '#0D9488',
  '#0F766E',
  '#14B8A6',
  '#2DD4BF',
  '#5EEAD4',
  '#64748B',
]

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
