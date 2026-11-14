import { describe, expect, it, vi, beforeEach } from 'vitest'
import { CandidateEmailRepositoryImpl } from '@/infrastructure/repositories/CandidateEmailRepositoryImpl'
import HttpClient from '@/infrastructure/http/HttpClient'

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: vi.fn(),
  },
}))

describe('CandidateEmailRepositoryImpl', () => {
  const mockGet = vi.fn()
  const mockPost = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(HttpClient.getAxiosInstance).mockReturnValue({
      get: mockGet,
      post: mockPost,
    } as any)
  })

  it('decides screening result via POST /applications/{id}/screening-result', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          import_id: 'imp-123',
          result: 'PASSED',
          note: 'Good match',
          screened_by: 'hr-1',
          screened_at: '2026-11-11T10:00:00Z',
        },
      },
    })

    const repo = CandidateEmailRepositoryImpl()
    const res = await repo.decideScreening('imp-123', {
      result: 'PASSED',
      note: 'Good match',
    })

    expect(mockPost).toHaveBeenCalledWith(
      'api/v1/applications/imp-123/screening-result',
      { result: 'PASSED', note: 'Good match' },
    )
    expect(res.result).toBe('PASSED')
  })

  it('fetches email preview via GET /applications/{id}/emails/cv-passed/preview', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          import_id: 'imp-123',
          session_id: 'session-1',
          recipient: 'candidate@example.com',
          recipient_source: 'CV',
          subject: 'Thông báo kết quả vòng hồ sơ',
          body: 'Chào ứng viên...',
          from_email: 'jobs@company.com',
          reply_to: 'jobs@company.com',
          warning: 'HR cần kiểm tra kỹ trước khi gửi.',
        },
      },
    })

    const repo = CandidateEmailRepositoryImpl()
    const res = await repo.previewCvPassedEmail('imp-123')

    expect(mockGet).toHaveBeenCalledWith(
      'api/v1/applications/imp-123/emails/cv-passed/preview',
      { signal: undefined },
    )
    expect(res.recipient).toBe('candidate@example.com')
  })

  it('enqueues passed email via POST /applications/{id}/emails/cv-passed', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'email-1',
          import_id: 'imp-123',
          status: 'QUEUED',
        },
      },
    })

    const repo = CandidateEmailRepositoryImpl()
    const res = await repo.sendCvPassedEmail('imp-123', {
      idempotency_key: 'key-123',
      recipient: 'candidate@example.com',
      subject: 'Tiêu đề',
      body: 'Nội dung',
    })

    expect(mockPost).toHaveBeenCalledWith(
      'api/v1/applications/imp-123/emails/cv-passed',
      {
        idempotency_key: 'key-123',
        recipient: 'candidate@example.com',
        subject: 'Tiêu đề',
        body: 'Nội dung',
      },
    )
    expect(res.status).toBe('QUEUED')
  })
})

