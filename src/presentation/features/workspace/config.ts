export const workspaceSections = [
  {
    id: 'overview',
    label: 'Tổng quan',
    icon: '◫',
    group: 'KHÔNG GIAN LÀM VIỆC',
  },
  {
    id: 'tasks',
    label: 'Việc của tôi',
    icon: '☑',
    group: 'KHÔNG GIAN LÀM VIỆC',
  },
  {
    id: 'requests',
    label: 'Yêu cầu tuyển dụng',
    icon: '▤',
    group: 'TUYỂN DỤNG',
  },
  {
    id: 'positions',
    label: 'Quản lý phiên tuyển dụng',
    icon: '▣',
    group: 'TUYỂN DỤNG',
  },
  {
    id: 'applications',
    label: 'Hồ sơ ứng tuyển',
    icon: '⇄',
    group: 'TUYỂN DỤNG',
  },
  {
    id: 'cv',
    label: 'CV Hub',
    icon: '▧',
    group: 'TUYỂN DỤNG',
  },
  {
    id: 'talent',
    label: 'Talent Pool',
    icon: '◇',
    group: 'TUYỂN DỤNG',
  },
  {
    id: 'interviews',
    label: 'Lịch phỏng vấn',
    icon: '▦',
    group: 'PHỐI HỢP & XÉT DUYỆT',
  },
  {
    id: 'availability',
    label: 'Thiết lập thời gian',
    icon: '⏰',
    group: 'PHỐI HỢP & XÉT DUYỆT',
  },
  {
    id: 'evaluations',
    label: 'Phiếu đánh giá',
    icon: '✎',
    group: 'PHỐI HỢP & XÉT DUYỆT',
  },
  {
    id: 'approvals',
    label: 'Phê duyệt',
    icon: '✓',
    group: 'PHỐI HỢP & XÉT DUYỆT',
  },
  {
    id: 'offers',
    label: 'Offer & Tiếp nhận',
    icon: '▱',
    group: 'PHỐI HỢP & XÉT DUYỆT',
  },
  {
    id: 'assignments',
    label: 'Phân công',
    icon: '◎',
    group: 'QUẢN LÝ',
  },
  {
    id: 'email',
    label: 'CV tiếp nhận',
    icon: '✉',
    group: 'QUẢN LÝ',
  },
  {
    id: 'email_templates',
    label: 'Mẫu email',
    icon: '✉',
    group: 'QUẢN LÝ',
  },
  {
    id: 'reports',
    label: 'Báo cáo',
    icon: '▥',
    group: 'QUẢN LÝ',
  },
  {
    id: 'admin',
    label: 'Quản trị hệ thống',
    icon: '⚙',
    group: 'HỆ THỐNG',
  },
] as const
export type WorkspaceSection = (typeof workspaceSections)[number]['id']

const implementedSections: readonly WorkspaceSection[] = [
  'overview',
  'requests',
  'positions',
  'cv',
  'interviews',
  'availability',
  'offers',
  'email',
  'email_templates',
  'admin',
]

export function isSectionVisibleForRole(
  id: WorkspaceSection,
  role?: string | { name?: string } | null,
): boolean {
  // Ẩn CV Hub theo yêu cầu
  if (id === 'cv') return false

  // Ẩn CV tiếp nhận (CV ngoài phiên) khỏi sidebar
  if (id === 'email') return false

  const roleName = (typeof role === 'string' ? role : role?.name || '').toLowerCase()
  if (roleName === 'admin') {
    return id === 'overview' || id === 'admin'
  }
  if (id === 'admin') return false

  // Ẩn các button unenable / chưa triển khai / không có quyền cho role
  return sectionDisabledReason(id, roleName) === null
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
  if (
    id === 'interviews' &&
    ![
      'hr',
      'recruiter',
      'hiring_manager',
      'hr_manager',
      'technical_interviewer',
      'interviewer',
    ].includes(lowerRole)
  )
    return 'Dành cho HR, Hiring Manager hoặc Interviewer'
  if (
    id === 'availability' &&
    ![
      'technical_interviewer',
      'interviewer',
    ].includes(lowerRole)
  )
    return 'Dành riêng cho Phỏng vấn viên'
  if (
    id === 'offers' &&
    !['hr', 'recruiter', 'hr_manager', 'admin'].includes(lowerRole)
  )
    return 'Dành cho HR hoặc HR Manager'
  if (id === 'email' && !['hr_manager', 'admin'].includes(lowerRole))
    return 'Dành cho HR Manager'
  if (id === 'email_templates' && !['hr_manager', 'admin'].includes(lowerRole))
    return 'Dành cho HR Manager'
  if (id === 'admin' && lowerRole !== 'admin')
    return 'Dành cho Quản trị viên'
  return null
}
