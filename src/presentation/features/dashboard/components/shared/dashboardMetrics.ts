// Hàm tính toán chỉ số KPI và dữ liệu biểu đồ dùng chung cho các dashboard.
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'

export type TimePeriod = 'week' | 'month' | 'year' | 'all'

export function getSlaRemainingDays(
  session: RecruitmentSession,
  now: Date,
): number | null {
  const targetDateStr = session.sla_due_at || session.application_deadline
  if (!targetDateStr) return null
  const target = new Date(targetDateStr)
  if (Number.isNaN(target.getTime())) return null

  const diffMs = target.getTime() - now.getTime()
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24))
}

export function isInTimePeriod(
  dateStr: string | null | undefined,
  period: TimePeriod,
  now: Date,
): boolean {
  if (period === 'all') return true
  if (!dateStr) return false
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return false

  if (period === 'year') {
    return d.getFullYear() === now.getFullYear()
  }

  if (period === 'month') {
    return (
      d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    )
  }

  if (period === 'week') {
    const current = new Date(now)
    const day = current.getDay()
    const diffToMonday = current.getDate() - day + (day === 0 ? -6 : 1)
    const startOfWeek = new Date(current.setDate(diffToMonday))
    startOfWeek.setHours(0, 0, 0, 0)

    const endOfWeek = new Date(startOfWeek)
    endOfWeek.setDate(startOfWeek.getDate() + 6)
    endOfWeek.setHours(23, 59, 59, 999)

    return d >= startOfWeek && d <= endOfWeek
  }

  return true
}

export function getCountdownBadge(days: number | null): {
  text: string
  variant: 'good' | 'warning' | 'danger' | 'neutral'
} {
  if (days === null) {
    return { text: 'Chưa đặt hạn', variant: 'neutral' }
  }
  if (days < 0) {
    return { text: `Quá hạn ${Math.abs(days)} ngày`, variant: 'danger' }
  }
  if (days === 0) {
    return { text: 'Hết hạn hôm nay', variant: 'danger' }
  }
  if (days <= 2) {
    return { text: `Còn ${days} ngày (Khẩn)`, variant: 'danger' }
  }
  if (days <= 5) {
    return { text: `Còn ${days} ngày`, variant: 'warning' }
  }
  return { text: `Còn ${days} ngày`, variant: 'good' }
}
