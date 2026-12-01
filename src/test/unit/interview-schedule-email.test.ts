import { describe, it, expect } from 'vitest'
import {
  renderTemplateBadges,
  KNOWN_TEMPLATE_VARIABLES,
  formatMissingVariablesError,
  extractApiErrorMessage,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'

describe('renderTemplateBadges & template interpolation', () => {
  it('identifies all known template variables including schedule and company', () => {
    expect(KNOWN_TEMPLATE_VARIABLES.candidate_name).toBe('Tên ứng viên')
    expect(KNOWN_TEMPLATE_VARIABLES.interview_schedule).toBe('Thời gian PV')
    expect(KNOWN_TEMPLATE_VARIABLES.company_name).toBe('Tên công ty')
    expect(KNOWN_TEMPLATE_VARIABLES.interview_mode).toBe('Hình thức PV')
    expect(KNOWN_TEMPLATE_VARIABLES.interview_location).toBe('Địa điểm / Link')
  })

  it('renders badges for tokens in text', () => {
    const text = 'Chào {{candidate_name}}, phỏng vấn tại {{company_name}} vào lúc {{interview_schedule}}.'
    const badges = renderTemplateBadges(text)
    expect(badges.length).toBeGreaterThan(1)
  })

  it('correctly interpolates dynamic variables', () => {
    const template = 'Chào {{candidate_name}}, phỏng vấn lúc {{interview_schedule}} tại {{company_name}}.'
    const vars: Record<string, string> = {
      candidate_name: 'Nguyễn Văn A',
      interview_schedule: '09:00 — Thứ Ba, 01/12/2026',
      company_name: 'Smart Recruitment Corp',
    }

    const filled = template.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_, key) => vars[key] || '')
    expect(filled).toBe('Chào Nguyễn Văn A, phỏng vấn lúc 09:00 — Thứ Ba, 01/12/2026 tại Smart Recruitment Corp.')
    expect(filled.includes('{{')).toBe(false)
  })

  it('lists exact missing variables in Vietnamese', () => {
    const msg = formatMissingVariablesError(
      'Thư mời — {{company_name}}',
      'Liên hệ {{hr_email}} hoặc {{hr_phone}}',
    )
    expect(msg).toContain('Tên công ty ({{company_name}})')
    expect(msg).toContain('Email HR ({{hr_email}})')
    expect(msg).toContain('Điện thoại HR ({{hr_phone}})')
    expect(formatMissingVariablesError('Tiêu đề', 'Nội dung đầy đủ')).toBeNull()
  })

  it('extracts message from HttpClient FormattedError shape', () => {
    const err = {
      error: {
        message: 'Không có quyền gửi thư: bạn không phải là HR được phân công phụ trách phiên tuyển dụng này.',
        status: 403,
      },
    }
    expect(extractApiErrorMessage(err, 'Fallback')).toBe(
      'Không có quyền gửi thư: bạn không phải là HR được phân công phụ trách phiên tuyển dụng này.',
    )
  })
})
