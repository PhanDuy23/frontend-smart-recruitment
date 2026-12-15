import type { ReactNode } from 'react'
import { KpiGlyph, type KpiGlyphKind } from './KpiGlyph'

export interface KpiCardProps {
  title: string
  value: ReactNode
  note: string
  icon: KpiGlyphKind
  semantic: string
  active?: boolean
  onClick?: () => void
}

export function KpiCard({
  title,
  value,
  note,
  icon,
  semantic,
  active,
  onClick,
}: KpiCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-active={active}
      className={`hrmc-kpi ${semantic}`}
    >
      <span className={`hrmc-icon ${semantic}`}>
        <KpiGlyph kind={icon} />
      </span>
      <span className="hrmc-kpi-label">{title}</span>
      <strong>{value}</strong>
      <span className="hrmc-kpi-note">{note}</span>
      <span className="hrmc-kpi-arrow" aria-hidden="true">
        ↗
      </span>
    </button>
  )
}
