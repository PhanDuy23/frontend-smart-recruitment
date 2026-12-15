import { describe, expect, it, vi, beforeEach } from 'vitest'
import { CVRepositoryImpl } from '@/infrastructure/repositories/CVRepositoryImpl'
import HttpClient from '@/infrastructure/http/HttpClient'

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: vi.fn(),
  },
}))

describe('CVRepositoryImpl update methods', () => {
  const mockPatch = vi.fn()
  const mockGet = vi.fn()
  const mockPost = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(HttpClient.getAxiosInstance).mockReturnValue({
      patch: mockPatch,
      get: mockGet,
      post: mockPost,
    } as any)
  })

  it('updates CV profile via PATCH /api/v1/cvs/{id}', async () => {
    mockPatch.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cv-1',
          title: 'Senior Developer',
          summary: 'Experienced dev',
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.updateCv('cv-1', {
      title: 'Senior Developer',
      summary: 'Experienced dev',
    })

    expect(mockPatch).toHaveBeenCalledWith('api/v1/cvs/cv-1', {
      title: 'Senior Developer',
      summary: 'Experienced dev',
    })
    expect(res.title).toBe('Senior Developer')
  })

  it('updates CV note via PATCH /api/v1/cvs/{id}/note', async () => {
    mockPatch.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cv-1',
          note: 'Phù hợp làm Tech Lead',
          updated_at: '2026-11-11T12:00:00Z',
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.updateCvNote('cv-1', 'Phù hợp làm Tech Lead')

    expect(mockPatch).toHaveBeenCalledWith('api/v1/cvs/cv-1/note', {
      note: 'Phù hợp làm Tech Lead',
    })
    expect(res.note).toBe('Phù hợp làm Tech Lead')
  })

  it('updates candidate profile via PATCH /api/v1/candidates/{id}', async () => {
    mockPatch.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cand-1',
          full_name: 'Nguyễn Văn B',
          email: 'b@example.com',
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.updateCandidate('cand-1', {
      full_name: 'Nguyễn Văn B',
      email: 'b@example.com',
    })

    expect(mockPatch).toHaveBeenCalledWith('api/v1/candidates/cand-1', {
      full_name: 'Nguyễn Văn B',
      email: 'b@example.com',
    })
    expect(res.full_name).toBe('Nguyễn Văn B')
  })

  it('gets extraction status via GET /api/v1/cvs/files/{fileId}/extraction', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          cv_file_id: 'file-123',
          cv_id: 'cv-123',
          processing_status: 'review_required',
          needs_review: true,
          extracted_text: 'Trần Văn A, Kỹ sư phần mềm...',
          report: { engine: 'SenOCR-Vi' },
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.getExtractionStatus('file-123')

    expect(mockGet).toHaveBeenCalledWith('api/v1/cvs/files/file-123/extraction')
    expect(res.cv_file_id).toBe('file-123')
    expect(res.processing_status).toBe('review_required')
    expect(res.extracted_text).toBe('Trần Văn A, Kỹ sư phần mềm...')
  })

  it('confirms OCR text via POST /api/v1/cvs/files/{fileId}/extraction/confirm', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          cv_file_id: 'file-123',
          cv_id: 'cv-123',
          processing_status: 'pending',
          stage: 'queued',
          needs_review: false,
          extracted_text: 'Văn bản đã sửa chuẩn xác',
          report: {},
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.confirmExtraction(
      'file-123',
      'Văn bản đã sửa chuẩn xác',
    )

    expect(mockPost).toHaveBeenCalledWith(
      'api/v1/cvs/files/file-123/extraction/confirm',
      { text: 'Văn bản đã sửa chuẩn xác' },
    )
    expect(res.processing_status).toBe('pending')
    expect(res.stage).toBe('queued')
  })

  it('fetches CV detail via GET /api/v1/cvs/{id}', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cv-456',
          title: 'Lead Software Engineer',
          status: 'ACTIVE',
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.getCvDetail('cv-456')

    expect(mockGet).toHaveBeenCalledWith('api/v1/cvs/cv-456')
    expect(res.id).toBe('cv-456')
    expect(res.title).toBe('Lead Software Engineer')
  })

  it('updates CV status via PATCH /api/v1/cvs/{id}/status', async () => {
    mockPatch.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cv-456',
          status: 'CV_PASSED',
          updated_at: '2026-11-14T20:00:00Z',
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.updateCvStatus('cv-456', 'CV_PASSED')

    expect(mockPatch).toHaveBeenCalledWith('api/v1/cvs/cv-456/status', {
      status: 'CV_PASSED',
    })
    expect(res.status).toBe('CV_PASSED')
  })

  it('updates interview schedule via PATCH /api/v1/cvs/{id}/interview-schedule', async () => {
    mockPatch.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cv-456',
          interview_schedule: '2026-11-20T10:00:00Z',
          updated_at: '2026-11-14T20:00:00Z',
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.updateInterviewSchedule(
      'cv-456',
      '2026-11-20T10:00:00Z',
    )

    expect(mockPatch).toHaveBeenCalledWith(
      'api/v1/cvs/cv-456/interview-schedule',
      { interview_schedule: '2026-11-20T10:00:00Z' },
    )
    expect(res.interview_schedule).toBe('2026-11-20T10:00:00Z')
  })

  it('downloads CV file via GET /api/v1/cvs/{id}/file as blob', async () => {
    const fakeBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    mockGet.mockResolvedValueOnce({
      data: fakeBlob,
    })

    const repo = CVRepositoryImpl()
    const res = await repo.downloadCvFile('cv-456')

    expect(mockGet).toHaveBeenCalledWith('api/v1/cvs/cv-456/file', {
      responseType: 'blob',
    })
    expect(res).toBe(fakeBlob)
  })

  it('generates CV file download URL correctly', () => {
    const repo = CVRepositoryImpl()
    const url = repo.getCvFileDownloadUrl('cv-456')
    expect(url).toContain('/api/v1/cvs/cv-456/file')
  })

  it('updates CV profile with technical and soft skills payload', async () => {
    mockPatch.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cv-99',
          title: 'Fullstack Tech Lead',
          skills: [
            { name: 'TypeScript', skill_type: 'TECHNICAL', months_of_experience: 48 },
            { name: 'Leadership', skill_type: 'SOFT', months_of_experience: 24 },
          ],
        },
      },
    })

    const repo = CVRepositoryImpl()
    const res = await repo.updateCv('cv-99', {
      title: 'Fullstack Tech Lead',
      skills: [
        { name: 'TypeScript', skill_type: 'TECHNICAL', months_of_experience: 48 },
        { name: 'Leadership', skill_type: 'SOFT', months_of_experience: 24 },
      ],
    })

    expect(mockPatch).toHaveBeenCalledWith('api/v1/cvs/cv-99', {
      title: 'Fullstack Tech Lead',
      skills: [
        { name: 'TypeScript', skill_type: 'TECHNICAL', months_of_experience: 48 },
        { name: 'Leadership', skill_type: 'SOFT', months_of_experience: 24 },
      ],
    })
    expect(res.skills).toHaveLength(2)
  })
})

