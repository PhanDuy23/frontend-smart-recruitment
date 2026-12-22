// Tập icon SVG gọn nhẹ dùng trong các thẻ KPI và bảng điều phối.
export type KpiGlyphKind =
  | 'briefcase'
  | 'file'
  | 'check'
  | 'clock'
  | 'users'
  | 'lock'
  | 'shield'
  | 'today'
  | 'upcoming'
  | 'slots'
  | 'total'

const GLYPH_PATHS: Record<KpiGlyphKind, string> = {
  briefcase: 'M8 7V4h8v3M3 7h18v13H3zM3 12c6 3 12 3 18 0M11 12h2',
  file: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
  check: 'M5 13l4 4L19 7',
  clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  lock: 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  today:
    'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2',
  upcoming: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  slots: 'M5 13l4 4L19 7',
  total: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
}

export function KpiGlyph({ kind }: { kind: KpiGlyphKind }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={GLYPH_PATHS[kind]} />
    </svg>
  )
}
