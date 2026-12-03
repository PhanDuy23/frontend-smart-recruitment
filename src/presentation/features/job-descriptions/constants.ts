import type { HmJdStatus } from '@/domain/models/HmJd'

export const jdLabels: Record<HmJdStatus, string> = {
  DRAFT: 'Bản nháp',
  COMPLETED: 'Đã hoàn thiện',
  PENDING_COMPLETION: 'Chờ hoàn thiện',
  PENDING_HR: 'Chờ HR · luồng cũ',
  PENDING: 'Chờ duyệt · luồng cũ',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  REQUESTED_CHANGES: 'Yêu cầu chỉnh sửa',
}

export const jdFieldLabels: Record<string, string> = {
  benefits: 'Quyền lợi & đãi ngộ',
  employment_type: 'Loại hình công việc',
  work_mode: 'Hình thức làm việc',
  work_location: 'Địa điểm',
  contact_email: 'Email liên hệ',
  contact_phone: 'Số điện thoại',
  application_instructions: 'Hướng dẫn ứng tuyển',
}

export const jdValueLabels: Record<string, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  INTERNSHIP: 'Thực tập',
  CONTRACT: 'Hợp đồng',
  FREELANCE: 'Cộng tác tự do',
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Kết hợp',
  REMOTE: 'Từ xa',
}

export function formatJdDate(value: string): string {
  return new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })
}
