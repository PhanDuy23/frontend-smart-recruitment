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
  { id: 'admin', label: 'Quản trị hệ thống', icon: '⚙', group: 'HỆ THỐNG' },
] as const
export type WorkspaceSection = (typeof workspaceSections)[number]['id']

const implementedSections: readonly WorkspaceSection[] = [
  'overview',
  'requests',
  'positions',
  'cv',
  'email',
  'admin',
]

export function isSectionVisibleForRole(
  id: WorkspaceSection,
  role?: string | { name?: string } | null,
): boolean {
  const roleName = (
    typeof role === 'string' ? role : role?.name || ''
  ).toLowerCase()
  if (roleName === 'admin') {
    // Chỉ ẩn các phân hệ tuyển dụng khi là Admin
    return id === 'overview' || id === 'admin'
  }
  // Các role khác: giữ nguyên danh sách các phân hệ, ẩn menu Quản trị hệ thống
  return id !== 'admin'
}

export function sectionDisabledReason(
  id: WorkspaceSection,
  role?: string,
): string | null {
  if (!implementedSections.includes(id)) return 'Chưa triển khai'
  const lowerRole = role?.toLowerCase() || ''
  if (
    id === 'requests' &&
    !['hiring_manager', 'hr_manager', 'admin'].includes(lowerRole)
  )
    return 'Dành cho HM hoặc HR Manager'
  if (
    id === 'positions' &&
    !['hr', 'hiring_manager', 'hr_manager'].includes(lowerRole)
  )
    return 'Dành cho HR, HM hoặc HR Manager'
  if (id === 'email' && !['hr_manager', 'admin'].includes(lowerRole))
    return 'Dành cho HR Manager'
  if (id === 'admin' && lowerRole !== 'admin') return 'Dành cho Quản trị viên'
  return null
}
