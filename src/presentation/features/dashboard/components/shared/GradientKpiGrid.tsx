// Lưới thẻ KPI nền gradient dùng chung trên 5 dashboard theo vai trò.
import type { ReactNode } from 'react'
import { KpiGlyph, type KpiGlyphKind } from './KpiGlyph'

export type GradientKpiColor = 'blue' | 'amber' | 'green' | 'rose'

export interface GradientKpiItem {
  id: string
  title: string
  value: ReactNode
  note: string
  icon: KpiGlyphKind
  color: GradientKpiColor
  active?: boolean
  onClick: () => void
}

export interface GradientKpiGridProps {
  items: GradientKpiItem[]
  wrapWithOverview?: boolean
  ariaLabel?: string
}

export function GradientKpiGrid({
  items,
  wrapWithOverview = false,
  ariaLabel,
}: GradientKpiGridProps) {
  const grid = (
    <section
      className="grid metrics"
      style={{ margin: 0 }}
      aria-label={ariaLabel}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={Boolean(item.active)}
          className={`metric ${item.color}${item.active ? ' active' : ''}`}
          onClick={item.onClick}
        >
          <div className="row">
            <span className="label">{item.title}</span>
            <KpiGlyph kind={item.icon} />
          </div>
          <div className="num">{item.value}</div>
          <small>{item.note}</small>
        </button>
      ))}
    </section>
  )

  if (wrapWithOverview) {
    return (
      <div
        className="hr-overview"
        style={{ padding: 0, background: 'transparent' }}
      >
        {grid}
      </div>
    )
  }
  return grid
}
