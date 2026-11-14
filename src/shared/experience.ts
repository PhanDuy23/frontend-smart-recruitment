/**
 * Helper quy đổi kinh nghiệm (Năm <-> Tháng) giữa Frontend và Backend.
 * - Backend: Lưu trữ dạng số nguyên tháng (min_experience_months).
 * - Frontend: Nhập liệu và hiển thị dạng năm, làm tròn về mốc .0 và .5 gần nhất.
 */

/**
 * 1. Làm tròn số năm về mốc .0 hoặc .5 gần nhất.
 * Công thức: Math.round(years * 2) / 2
 * Ví dụ:
 * - 1.2 -> 1.0
 * - 1.3 -> 1.5
 * - 1.7 -> 1.5
 * - 1.8 -> 2.0
 */
export function roundToHalfYear(years: number): number {
  if (!Number.isFinite(years)) return 0
  return Math.round(years * 2) / 2
}

/**
 * 2. DỮ LIỆU XUẤT (Backend months -> Frontend years):
 * Chuyển số tháng từ backend thành số năm (đã làm tròn .0 / .5).
 */
export function monthsToRoundedYears(
  months: number | null | undefined,
): number | null {
  if (months == null) return null
  if (months <= 0) return 0
  return Math.round(months / 6) * 0.5
}

/**
 * Hiển thị số năm kinh nghiệm dạng văn bản cho UI (Bảng, Thẻ thông tin, Modal)
 * Ví dụ:
 * - null / undefined -> fallback ('Chưa yêu cầu')
 * - 0 -> 'Không yêu cầu kinh nghiệm'
 * - 6 -> '0.5 năm'
 * - 12 -> '1 năm'
 * - 14 -> '1 năm'
 * - 18 -> '1.5 năm'
 * - 20 -> '1.5 năm'
 * - 24 -> '2 năm'
 */
export function formatExperienceYears(
  months: number | null | undefined,
  fallback = 'Chưa yêu cầu',
): string {
  const years = monthsToRoundedYears(months)
  if (years == null) return fallback
  if (years === 0) return 'Không yêu cầu kinh nghiệm'
  return `${years} năm`
}

/**
 * Chuyển số tháng thành chuỗi số năm để điền vào ô input của form.
 * Ví dụ:
 * - null / undefined -> ''
 * - 0 -> '0'
 * - 12 -> '1'
 * - 18 -> '1.5'
 * - 20 -> '1.5'
 * - 24 -> '2'
 */
export function monthsToYearsInput(months: number | null | undefined): string {
  if (months == null) return ''
  if (months <= 0) return '0'
  const years = monthsToRoundedYears(months)
  return years !== null ? years.toString() : ''
}

/**
 * 3. DỮ LIỆU NHẬP (Frontend years -> Backend months):
 * Nhận giá trị năm người dùng nhập, làm tròn về mốc .0 / .5 rồi nhân 12 để gửi về backend.
 * Ví dụ:
 * - '' / null / undefined -> null
 * - '0' -> 0
 * - '0.5' -> 6
 * - '1' -> 12
 * - '1.2' -> làm tròn 1.0 -> 12
 * - '1.3' -> làm tròn 1.5 -> 18
 * - '1.5' -> 18
 * - '1.8' -> làm tròn 2.0 -> 24
 * - '2' -> 24
 */
export function yearsToMonths(
  yearsVal: string | number | null | undefined,
): number | null {
  if (yearsVal == null) return null
  const str =
    typeof yearsVal === 'string' ? yearsVal.trim() : yearsVal.toString()
  if (str === '') return null

  const num = Number(str)
  if (Number.isNaN(num) || num < 0) return null
  if (num === 0) return 0

  const roundedYears = roundToHalfYear(num)
  return Math.round(roundedYears * 12)
}

