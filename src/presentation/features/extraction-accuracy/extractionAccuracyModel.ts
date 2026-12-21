// Hàm xử lý và chuẩn hóa dữ liệu đánh giá độ chính xác trích xuất CV.
import type { ExtractionListKey } from '@/domain/models/ExtractionAccuracy'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'

export function formatSessionOptionLabel(session: RecruitmentSession): string {
  const code = session.intake_code
    ? `#${session.intake_code}`
    : session.id.slice(0, 8)
  const role = session.jd_role || 'Vị trí tuyển dụng'
  const status = session.status === 'OPEN' ? 'Đang mở' : 'Đã kết thúc'
  return `${code} · ${role} (${status})`
}

export function formatAccuracyPct(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(1)}%`
}

export function formatScalarValue(value: unknown): string {
  if (value == null || value === '') return '—'
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

export function accuracyHeatClass(
  value: number | null | undefined,
): string {
  if (value == null || Number.isNaN(value)) {
    return 'bg-slate-100 text-slate-500 dark:bg-[#1C2538] dark:text-slate-400'
  }
  if (value >= 0.9) {
    return 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
  }
  if (value >= 0.75) {
    return 'bg-teal-50 text-teal-900 dark:bg-teal-950/40 dark:text-teal-200'
  }
  if (value >= 0.5) {
    return 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
  }
  return 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
}

export const LIST_SECTION_ORDER: {
  key: ExtractionListKey
  short: string
}[] = [
  { key: 'skills', short: 'Kỹ năng' },
  { key: 'projects', short: 'Dự án' },
  { key: 'certificates', short: 'Chứng chỉ' },
  { key: 'educations', short: 'Học vấn' },
  { key: 'languages', short: 'Ngôn ngữ' },
]