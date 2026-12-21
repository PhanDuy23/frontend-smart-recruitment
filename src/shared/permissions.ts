/**
 * Centralized capability-based permission helper (Mức 1).
 *
 * Replaces scattered role-name checks (`isHiringManager`, `isHrManager`, `isHr`, ...)
 * across features with a single source of truth aligned with backend RBAC.
 */

export type NormalizedRole =
  | 'admin'
  | 'hr_manager'
  | 'hr'
  | 'hiring_manager'
  | 'interviewer'
  | 'unknown'

export type RoleInput = string | { id?: number; name?: string } | null | undefined

export function normalizeRole(role: RoleInput): NormalizedRole {
  const raw = (
    typeof role === 'string' ? role : role?.name || ''
  )
    .trim()
    .toLowerCase()

  if (!raw) return 'unknown'
  if (raw === 'admin' || raw.includes('quản trị')) return 'admin'
  if (
    raw === 'hr_manager' ||
    raw.includes('hr_manager') ||
    raw.includes('trưởng phòng')
  ) {
    return 'hr_manager'
  }
  if (raw === 'hiring_manager' || raw.includes('hiring_manager')) {
    return 'hiring_manager'
  }
  if (
    raw === 'technical_interviewer' ||
    raw === 'interviewer' ||
    raw.includes('interviewer') ||
    raw.includes('phỏng vấn')
  ) {
    return 'interviewer'
  }
  if (raw === 'hr' || raw === 'recruiter' || raw.includes('nhân sự')) {
    return 'hr'
  }
  return 'unknown'
}

export interface RolePermissions {
  role: NormalizedRole
  isAdmin: boolean
  isHrManager: boolean
  isHr: boolean
  isHiringManager: boolean
  isInterviewer: boolean

  // JD module
  canViewJds: boolean
  canCreateJd: boolean
  canEditJdContent: boolean
  canCompleteJd: boolean
  canRejectJd: boolean

  // Recruitment Sessions & CVs
  canViewSessions: boolean
  canManageSessions: boolean
  canUploadCv: boolean
  canManageCvs: boolean
  canReviewGmailCvs: boolean
  canSyncGmail: boolean

  // Interviews & Availability
  canViewInterviews: boolean
  canManageSchedules: boolean
  canManageAvailability: boolean
  canSendCandidateEmail: boolean

  // Offers
  canViewOffers: boolean
  canManageOffers: boolean

  // System & Templates
  canManageEmailTemplates: boolean
  canAccessAdmin: boolean
}

export function getRolePermissions(roleInput: RoleInput): RolePermissions {
  const role = normalizeRole(roleInput)

  const isAdmin = role === 'admin'
  const isHrManager = role === 'hr_manager'
  const isHr = role === 'hr'
  const isHiringManager = role === 'hiring_manager'
  const isInterviewer = role === 'interviewer'

  return {
    role,
    isAdmin,
    isHrManager,
    isHr,
    isHiringManager,
    isInterviewer,

    // JD
    canViewJds: isHiringManager || isHrManager || isAdmin,
    canCreateJd: isHiringManager,
    canEditJdContent: isHiringManager,
    canCompleteJd: isHrManager,
    canRejectJd: isHrManager,

    // Recruitment Sessions & CVs
    canViewSessions: isHr || isHrManager || isHiringManager,
    canManageSessions: isHrManager,
    canUploadCv: isHr || isHrManager,
    canManageCvs: isHr || isHrManager,
    canReviewGmailCvs: isHr || isHrManager,
    canSyncGmail: isHrManager,

    // Interviews & Availability
    canViewInterviews:
      isHr || isHrManager || isHiringManager || isInterviewer,
    canManageSchedules: isHr || isHrManager || isAdmin,
    canManageAvailability: isInterviewer,
    canSendCandidateEmail: isHr,

    // Offers (backend: HR/HR_MANAGER read+write, HIRING_MANAGER read-only)
    canViewOffers: isHr || isHrManager || isHiringManager || isAdmin,
    canManageOffers: isHr || isHrManager,

    // System & Templates
    canManageEmailTemplates: isHrManager || isAdmin,
    canAccessAdmin: isAdmin,
  }
}
