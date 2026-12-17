export const criteria = [
  { key: 'sessions', label: 'Phiên đang phụ trách', color: '#3777c9' },
  { key: 'waiting_cvs', label: 'CV đang chờ', color: '#8059c5' },
  { key: 'sla_pressure', label: 'Phiên chịu áp lực hạn', color: '#b97114' },
  { key: 'missing', label: 'Chỉ tiêu còn thiếu', color: '#0e8979' },
] as const

export type Criterion = (typeof criteria)[number]['key']

export interface Workload {
  sessions: number
  queues: Record<string, number>
  near: number
  overdue: number
  missing: number
  unknown: number
  unmatched: number
  score: number | null
}

export interface Session {
  id: string
  title: string
  intake_code: string
  assigned_hr_id: string | null
  hr_name: string | null
  deadline: 'overdue' | 'urgent' | 'near' | null
  sla_due_at: string | null
  headcount: number
  accepted: number
  missing: number
  needs_hr: boolean
  allocation_recommended: boolean
}

export interface WorkReview {
  interviews: number
  offers: number
  pending_mail: Record<string, number>
}

export interface HandoffChoice {
  id: string
  name: string
  before: Workload
  after: Workload
  source_after_score: number | null
  suggested: boolean
  confirmable: boolean
  blockers: string[]
  improvement: number | null
  spread_after: number | null
  review: WorkReview
}

export interface Snapshot {
  as_of: string
  sessions: Session[]
  alerts: Session[]
  staff: Array<Workload & { id: string; fullname: string }>
  allocation?: {
    status: 'insufficient_data' | 'review_transfer' | 'keep_assignment'
    weights: Record<Criterion, number>
    spread_before: number | null
    recommendations: Array<
      HandoffChoice & {
        session_id: string
        source_hr_id: string
        rank: number
      }
    >
  }
}

export interface HandoffPlan {
  session: Session
  source: Workload | null
  after_source: Workload | null
  spread_before: number | null
  recommendation:
    | 'review_assignment'
    | 'review_transfer'
    | 'insufficient_data'
    | 'keep_assignment'
  choices: Array<HandoffChoice & { version: string }>
}

const formatNumber = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 2,
})
export function number(value: number | null | undefined): string {
  return value == null ? '—' : formatNumber.format(value)
}

export function rawCriteria(workload: Workload): Record<Criterion, number> {
  // Aggregate the queue and SLA buckets only for display. Scores and ranks come from the API.
  return {
    sessions: workload.sessions,
    waiting_cvs: Object.values(workload.queues).reduce(
      (total, count) => total + count,
      0,
    ),
    sla_pressure: workload.near + workload.overdue,
    missing: workload.missing,
  }
}

export function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined
  const e = error as {
    status?: number
    error?: { status?: number }
    response?: { status?: number }
  }
  return e.error?.status ?? e.response?.status ?? e.status
}

export function sessionReason(session: Session): string {
  if (session.needs_hr) return 'Chưa có HR hợp lệ'
  if (session.deadline === 'overdue') return 'Quá hạn tuyển đủ người'
  if (session.deadline === 'urgent') return 'Còn tối đa 2 ngày'
  if (session.deadline === 'near') return 'Gần hạn tuyển đủ người'
  if (session.allocation_recommended) return 'Có phương án cải thiện workload'
  return 'Phiên đang mở'
}
