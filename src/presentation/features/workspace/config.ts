export const workspaceSections = [
  {
    id: 'overview',
    label: 'Tổng quan',
    icon: '◫',
    group: 'KHÔNG GIAN LÀM VIỆC',
  },
  { id: 'tasks', label: 'Việc của tôi', icon: '☑', group: '' },
  { id: 'requests', label: 'Yêu cầu & JD', icon: '▤', group: 'TUYỂN DỤNG' },
  { id: 'positions', label: 'Vị trí tuyển dụng', icon: '▣', group: '' },
  { id: 'applications', label: 'Hồ sơ ứng tuyển', icon: '⇄', group: '' },
  { id: 'cv', label: 'CV Hub', icon: '▧', group: '' },
  { id: 'talent', label: 'Talent Pool', icon: '◇', group: '' },
  {
    id: 'interviews',
    label: 'Lịch phỏng vấn',
    icon: '▦',
    group: 'PHỐI HỢP & XÉT DUYỆT',
  },
  { id: 'evaluations', label: 'Phiếu đánh giá', icon: '✎', group: '' },
  { id: 'approvals', label: 'Phê duyệt', icon: '✓', group: '' },
  { id: 'offers', label: 'Offer & Tiếp nhận', icon: '▱', group: '' },
  { id: 'assignments', label: 'Phân công', icon: '◎', group: 'QUẢN LÝ' },
  { id: 'email', label: 'CV tiếp nhận', icon: '✉', group: '' },
  { id: 'reports', label: 'Báo cáo', icon: '▥', group: '' },
] as const
export type WorkspaceSection = (typeof workspaceSections)[number]['id']

const implementedSections: readonly WorkspaceSection[] = [
  'overview',
  'requests',
  'cv',
  'email',
]
export function sectionDisabledReason(
  id: WorkspaceSection,
  role?: string,
): string | null {
  if (!implementedSections.includes(id)) return 'Chưa triển khai'
  if (
    id === 'requests' &&
    !['hiring_manager', 'hr_manager'].includes(role?.toLowerCase() || '')
  )
    return 'Dành cho HM hoặc HR Manager'
  if (id === 'email' && role?.toLowerCase() !== 'hr_manager')
    return 'Dành cho HR Manager'
  return null
}
