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
  { id: 'email', label: 'Email tuyển dụng', icon: '✉', group: '' },
  { id: 'reports', label: 'Báo cáo', icon: '▥', group: '' },
] as const
export type WorkspaceSection = (typeof workspaceSections)[number]['id']
