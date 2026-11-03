import type { WorkspaceSection } from './config'

const paths: Record<WorkspaceSection, string> = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tasks: 'M5 3h14v18H5z M8 8l2 2 4-4 M8 15h8',
  requests: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  positions: 'M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v3h4v-3',
  applications: 'M8 7h13 M17 3l4 4-4 4 M16 17H3 M7 13l-4 4 4 4',
  cv: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h4',
  talent: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M5 21v-3a7 7 0 0 1 14 0v3',
  interviews: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2',
  evaluations: 'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',
  approvals: 'M4 12l5 5L20 6',
  offers: 'M3 7h18v14H3z M7 7V3h10v4 M3 12h18',
  assignments:
    'M5 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M19 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M5 9v9h11 M8 6h11v9',
  email: 'M3 5h18v14H3z M3 5l9 8 9-8',
  reports: 'M4 3v18h17 M8 17v-5 M13 17V8 M18 17V4',
  admin:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
}
export default function WorkspaceIcon({ name }: { name: WorkspaceSection }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
