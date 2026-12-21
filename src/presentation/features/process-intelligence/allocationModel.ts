// Type, nhãn tiêu chí và hàm tính toán/kiểm chứng bàn giao phiên tuyển dụng.
﻿import type {
  Session,
  Workload,
  Snapshot,
} from '@/domain/models/RecruitmentAllocation'
export type {
  Session,
  Workload,
  HandoffPlan,
  HandoffChoice,
  WorkReview,
  Snapshot,
} from '@/domain/models/RecruitmentAllocation'

export const criteria = [
  { key: 'sessions', label: 'Phiên đang phụ trách' },
  { key: 'waiting_cvs', label: 'CV chờ xử lý' },
  { key: 'sla_pressure', label: 'Phiên chịu áp lực SLA' },
  { key: 'missing', label: 'Nhân sự còn thiếu' },
] as const

export type Criterion = (typeof criteria)[number]['key']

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

export type Proposal = Snapshot['allocation']['recommendations'][number]

export function queueCount(
  session: Pick<Session, 'queues' | 'unknown' | 'unmatched'>,
) {
  if (session.unknown || session.unmatched) return null
  return Object.values(session.queues).reduce((a, b) => a + b, 0)
}

// The API determines urgency. Only format elapsed time from the same snapshot.
export function deadlineLabel(
  session: Pick<Session, 'deadline' | 'sla_due_at' | 'missing'>,
  asOf: string,
) {
  const { deadline, sla_due_at: due } = session
  if (!deadline)
    return !session.missing
      ? 'Đã đủ chỉ tiêu'
      : due
        ? 'Chưa gần hạn'
        : 'Chưa đặt SLA'
  const label = { overdue: 'Quá hạn', urgent: 'Khẩn cấp', near: 'Gần hạn' }[
    deadline
  ]
  if (!due) return label
  const delta = Date.parse(due) - Date.parse(asOf)
  if (!Number.isFinite(delta) || (deadline === 'overdue') !== delta < 0)
    return label
  if (!delta) return label + ' · Đến hạn'
  const hours = Math.abs(delta) / 3600000
  const remainder = Math.floor(hours % 24)
  const time =
    hours < 1
      ? 'dưới 1 giờ'
      : hours < 24
        ? Math.floor(hours) + ' giờ'
        : Math.floor(hours / 24) +
          ' ngày' +
          (remainder ? ` ${remainder} giờ` : '')
  return deadline === 'overdue' ? label + ' ' + time : label + ' · Còn ' + time
}
