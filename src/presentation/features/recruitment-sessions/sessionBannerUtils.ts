// Hàm tính mức độ khẩn cấp SLA/hạn chót hiển thị trên banner phiên.
export type SlaUrgency = 'none' | 'ok' | 'soon' | 'overdue'

export function getSlaUrgency(dStr?: string | null): SlaUrgency {
  if (!dStr) return 'none'
  const due = new Date(dStr)
  if (Number.isNaN(due.getTime())) return 'none'
  const now = new Date()
  const msPerDay = 86_400_000
  const daysLeft = (due.getTime() - now.getTime()) / msPerDay
  if (daysLeft < 0) return 'overdue'
  if (daysLeft <= 3) return 'soon'
  return 'ok'
}

function formatMoneyAmount(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  if (!Number.isFinite(num)) return String(value)
  return new Intl.NumberFormat('vi-VN').format(num)
}

export function formatSessionSalaryRange(
  salaryMin: string | number | null | undefined,
  salaryMax: string | number | null | undefined,
  currency?: string | null,
): string | null {
  const min = formatMoneyAmount(salaryMin)
  const max = formatMoneyAmount(salaryMax)
  const cur = (currency || 'VND').trim()
  if (min && max) return `${min} – ${max} ${cur}`
  if (min) return `Từ ${min} ${cur}`
  if (max) return `Đến ${max} ${cur}`
  return null
}