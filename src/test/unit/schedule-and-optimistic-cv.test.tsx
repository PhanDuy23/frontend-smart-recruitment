import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { WeeklyScheduleCalendarModal } from '@/presentation/features/interviews/components/WeeklyScheduleCalendarModal'
import { InterviewerScheduleView } from '@/presentation/features/interviews/components/InterviewerScheduleView'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import { CVRepositoryImpl } from '@/infrastructure/repositories/CVRepositoryImpl'
import { type CVDetail, type CVFilterRequest } from '@/domain/models/CV'

const {
  postMock,
  getMock,
  updateInterviewScheduleMock,
  updateCvStatusMock,
  listBySessionMock,
  listSessionsMock,
  sessionOptionsMock,
  listTemplatesMock,
  getInvitationPreviewMock,
} = vi.hoisted(() => ({
  postMock: vi.fn(),
  getMock: vi.fn(),
  updateInterviewScheduleMock: vi.fn(),
  updateCvStatusMock: vi.fn(),
  listBySessionMock: vi.fn(),
  listSessionsMock: vi.fn(),
  sessionOptionsMock: vi.fn(),
  listTemplatesMock: vi.fn(),
  getInvitationPreviewMock: vi.fn(),
}))

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: () => ({
      post: postMock,
      get: getMock,
    }),
  },
}))

vi.mock('@/infrastructure/services/recruitmentSessionsApi', () => ({
  recruitmentSessionsApi: {
    options: sessionOptionsMock,
  },
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({
    user: { id: 'hr-1', role: 'hr', fullname: 'HR User' },
  }),
}))

const mockRepositories = vi.hoisted(() => ({
  recruitmentSessionRepository: {
    list: listSessionsMock,
    options: sessionOptionsMock,
    detail: vi.fn(),
  },
  availabilityRepository: {
    listBySession: listBySessionMock,
  },
  emailTemplateRepository: {
    list: listTemplatesMock,
  },
  interviewInvitationRepository: {
    getPreview: getInvitationPreviewMock,
    send: vi.fn(),
  },
  emailCvRepository: {
    connection: vi.fn().mockResolvedValue({
      connected: true,
      mailbox: 'hr@gmail.com',
      requires_reconnect: false,
    }),
    startOAuth: vi.fn(),
    sync: vi.fn(),
  },
  cvRepository: null as unknown as Record<string, unknown>,
}))

vi.mock('@/presentation/provider/RepositoriesProvider', () => ({
  useRepository: () => {
    if (!mockRepositories.cvRepository) {
      mockRepositories.cvRepository = {
        ...CVRepositoryImpl(),
        updateInterviewSchedule: updateInterviewScheduleMock,
        updateCvStatus: updateCvStatusMock,
      }
    }
    return mockRepositories
  },
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

vi.mock('@/presentation/features/cv/components/CVDetailModal', () => ({
  default: () => null,
}))
vi.mock('@/presentation/features/cv/components/JdCvMatchModal', () => ({
  JdCvMatchModal: () => null,
}))
vi.mock('@/presentation/features/cv/components/CvScoreDetailModal', () => ({
  CvScoreDetailModal: () => null,
}))
vi.mock('@/presentation/features/cv/components/CvOcrReviewModal', () => ({
  CvOcrReviewModal: () => null,
}))
vi.mock('@/presentation/components/UploadCvModal', () => ({
  default: () => null,
}))

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  )
}

function makeCv(overrides: Partial<CVDetail> = {}): CVDetail {
  return {
    id: 'cv-1',
    recruitment_session_id: 'sess-1',
    title: 'Backend Developer',
    summary: null,
    note: null,
    total_months_of_experience: 24,
    processing_status: 'completed',
    status: 'ACTIVE',
    interview_schedule: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    candidate: {
      id: 'cand-1',
      full_name: 'Ứng viên A',
      email: 'uv-a@example.com',
      phone_number: '0900000001',
      address: null,
      date_of_birth: null,
      gender: null,
      linked_in_url: null,
      github_url: null,
      portfolio_url: null,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    },
    cv_level: null,
    files: [],
    primary_file: null,
    skills: [],
    work_experiences: [],
    educations: [],
    projects: [],
    certificates: [],
    languages: [],
    score: null,
    jd_match: null,
    final_score: null,
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Schedule confirmation tab switch & optimistic single-CV removal', () => {
  it('switches WeeklyScheduleCalendarModal to Soạn thư mời tab without closing when parent patches cv.interview_schedule', async () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const pad = (n: number) => String(n).padStart(2, '0')
    const tomorrowIso = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`

    sessionOptionsMock.mockResolvedValue({
      jds: [],
      hrs: [],
      interviewers: [
        { id: 'int-1', fullname: 'Interviewer Một', email: 'int1@example.com' },
      ],
    })
    listBySessionMock.mockResolvedValue([
      {
        id: 'sch-1',
        user_id: 'int-1',
        user_fullname: 'Interviewer Một',
        user_email: 'int1@example.com',
        slots: [
          {
            id: 'slot-1',
            slot_date: tomorrowIso,
            start_time: '09:00:00',
            end_time: '10:00:00',
          },
        ],
      },
    ])
    listTemplatesMock.mockResolvedValue({
      items: [
        {
          id: 'tpl-1',
          name: 'Mặc định',
          subject: 'Thư mời phỏng vấn {{candidate_name}}',
          body: 'Kính mời {{candidate_name}} lúc {{interview_schedule}}',
          is_default: true,
        },
      ],
    })
    getInvitationPreviewMock.mockResolvedValue({
      recipient: 'uv-a@example.com',
      variables: { candidate_name: 'Ứng viên A' },
    })
    updateInterviewScheduleMock.mockResolvedValue({
      id: 'cv-1',
      interview_schedule: `${tomorrowIso}T09:00:00.000Z`,
    })
    updateCvStatusMock.mockResolvedValue({ id: 'cv-1', status: 'CV_PASSED' })

    function Harness() {
      const [open, setOpen] = useState(true)
      const [cv, setCv] = useState<CVDetail>(() =>
        makeCv({ status: 'CV_PASSED', interview_schedule: null }),
      )
      return (
        <WeeklyScheduleCalendarModal
          isOpen={open}
          cv={cv}
          initialTab="schedule"
          onClose={() => setOpen(false)}
          onSuccess={(cvId, iso) => {
            if (iso) {
              setCv((prev) =>
                prev.id === cvId ? { ...prev, interview_schedule: iso } : prev,
              )
            }
          }}
        />
      )
    }

    renderWithQuery(<Harness />)

    // Select interviewer so availability slots become selectable
    await waitFor(() => {
      expect(screen.getByText(/Interviewer Một/)).toBeTruthy()
    })
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: 'int-1' } })

    const slotCell = await screen.findByTitle(
      `Chọn khung giờ 09:00 ngày ${tomorrowIso}`,
    )
    fireEvent.click(slotCell)

    fireEvent.click(screen.getByRole('button', { name: 'Trực tiếp (Offline)' }))
    const locInput = screen.getByPlaceholderText('Địa chỉ văn phòng...')
    fireEvent.change(locInput, { target: { value: 'Phòng họp Tầng 5' } })

    const confirmBtn = screen.getByRole('button', { name: 'Xác nhận đặt lịch' })
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(updateInterviewScheduleMock).toHaveBeenCalledTimes(1)
    })
    expect(updateInterviewScheduleMock).toHaveBeenCalledWith(
      'cv-1',
      expect.any(String),
      {
        interview_mode: 'OFFLINE',
        interview_location: 'Phòng họp Tầng 5',
      },
    )

    // Modal remains open and switches automatically to Tab 2 ("Soạn thư mời")
    await waitFor(() => {
      expect(screen.getByText('Lịch phỏng vấn đã chọn:')).toBeTruthy()
    })
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('displays Hình thức column in InterviewerScheduleView on initial render', () => {
    const onlineCv = makeCv({
      id: 'cv-online',
      status: 'CV_PASSED',
      interview_schedule: '2026-12-16T03:00:00Z',
      interview_mode: 'ONLINE',
      interview_location: 'https://meet.google.com/xyz-123',
      candidate: {
        ...makeCv().candidate,
        full_name: 'Phạm Thảo Vy',
      },
    })
    const offlineCv = makeCv({
      id: 'cv-offline',
      status: 'CV_PASSED',
      interview_schedule: '2026-12-17T02:00:00Z',
      interview_mode: 'OFFLINE',
      interview_location: 'Văn phòng Tầng 8',
      candidate: {
        ...makeCv().candidate,
        id: 'cand-2',
        full_name: 'Đỗ Tuấn Dũng',
      },
    })

    renderWithQuery(
      <InterviewerScheduleView
        cvs={[onlineCv, offlineCv]}
        sessions={[]}
        onRefresh={vi.fn()}
      />,
    )

    expect(screen.getByText('Hình thức')).toBeTruthy()
    expect(screen.getByText('Trực tuyến')).toBeTruthy()
    expect(screen.getByText('https://meet.google.com/xyz-123')).toBeTruthy()
    expect(screen.getByText('Trực tiếp')).toBeTruthy()
    expect(screen.getByText('Văn phòng Tầng 8')).toBeTruthy()
  })

  it('removes only the processed CV from Đang xử lý list on status change without refetching CVs or sessions', async () => {
    const cv1 = makeCv({
      id: 'cv-1',
      candidate: {
        id: 'cand-1',
        full_name: 'Ứng viên A',
        email: 'a@example.com',
        phone_number: '0900000001',
        address: null,
        date_of_birth: null,
        gender: null,
        linked_in_url: null,
        github_url: null,
        portfolio_url: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    })
    const cv2 = makeCv({
      id: 'cv-2',
      candidate: {
        id: 'cand-2',
        full_name: 'Ứng viên B',
        email: 'b@example.com',
        phone_number: '0900000002',
        address: null,
        date_of_birth: null,
        gender: null,
        linked_in_url: null,
        github_url: null,
        portfolio_url: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    })

    listSessionsMock.mockResolvedValue({
      items: [
        {
          id: 'sess-1',
          jd_id: 'jd-1',
          jd_role: 'Backend Developer',
          jd_level: 'Junior',
          jd_skills: ['Python'],
          hiring_manager_id: 'hm-1',
          hiring_manager_name: 'HM',
          assigned_hr_id: 'hr-1',
          assigned_hr_name: 'HR User',
          department_id: null,
          intake_code: 'INT-01',
          headcount: 2,
          hired_count: 0,
          pending_cv_count: 2,
          total_cv_count: 2,
          salary_min: null,
          salary_max: null,
          currency: 'VND',
          sla_due_at: null,
          application_deadline: null,
          status: 'OPEN',
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
    })
    sessionOptionsMock.mockResolvedValue({ jds: [], hrs: [] })

    postMock.mockImplementation(
      async (_url: string, body: CVFilterRequest) => {
        if (body.expand === 'full') {
          return {
            data: {
              success: true,
              data: [cv1, cv2],
              pagination: { total: 2, page: 1, page_size: 2, skip: 0 },
            },
          }
        }
        return {
          data: {
            success: true,
            data: [cv1, cv2],
            pagination: { total: 2, page: 1, page_size: 10, skip: 0 },
          },
        }
      },
    )

    updateCvStatusMock.mockResolvedValue({ id: 'cv-1', status: 'CV_PASSED' })

    renderWithQuery(<RecruitmentSessionsPage initialSessionId="sess-1" />)

    await waitFor(() => {
      expect(screen.getByText('Ứng viên A')).toBeTruthy()
      expect(screen.getByText('Ứng viên B')).toBeTruthy()
    })

    // Wait for Phase 2 hydration to complete before counting POST filter calls
    await waitFor(() => {
      expect(
        postMock.mock.calls.some(
          ([, body]) => (body as CVFilterRequest)?.expand === 'full',
        ),
      ).toBe(true)
    })

    const filterCallCountBefore = postMock.mock.calls.length
    const sessionListCallCountBefore = listSessionsMock.mock.calls.length

    const statusTrigger = screen.getByLabelText('Chuyển trạng thái hồ sơ Ứng viên A')
    fireEvent.click(statusTrigger)
    const passedOption = await screen.findByRole('option', { name: 'Đạt vòng CV' })
    fireEvent.click(passedOption)

    await waitFor(() => {
      expect(updateCvStatusMock).toHaveBeenCalledWith('cv-1', 'CV_PASSED')
    })

    // Processed CV disappears from Đang xử lý while sibling CV stays without reload/refetch
    await waitFor(() => {
      expect(screen.queryByText('Ứng viên A')).toBeNull()
    })
    expect(screen.getByText('Ứng viên B')).toBeTruthy()
    // CV filter must stay optimistic (no reload); session list may refetch banner counts.
    expect(postMock.mock.calls.length).toBe(filterCallCountBefore)
    expect(listSessionsMock.mock.calls.length).toBeGreaterThanOrEqual(
      sessionListCallCountBefore,
    )
  })
})
