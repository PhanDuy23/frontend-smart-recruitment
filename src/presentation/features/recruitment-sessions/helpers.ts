// Hàm tiện ích định dạng ngày tháng và mã tiếp nhận cho phiên tuyển dụng.
/** User-facing intake code; avoids raw placeholders like `no-code`. */
export function formatIntakeCodeDisplay(code?: string | null): string {
  const trimmed = code?.trim()
  if (!trimmed || trimmed === 'no-code') return 'Chưa có mã'
  return `#${trimmed}`
}

export function formatIntakeEmailTag(code?: string | null): string {
  const trimmed = code?.trim()
  if (!trimmed || trimmed === 'no-code') return 'ma-tiep-nhan'
  return trimmed
}

export function formatDate(dStr?: string | null): string {
  if (!dStr) return '--'
  const d = new Date(dStr)
  if (Number.isNaN(d.getTime())) return dStr
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}
