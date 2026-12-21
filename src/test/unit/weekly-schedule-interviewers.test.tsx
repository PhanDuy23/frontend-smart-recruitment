import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode } from 'react'
import { WeeklyScheduleCalendarModal } from '@/presentation/features/interviews/components/WeeklyScheduleCalendarModal'
import type { CVDetail } from '@/domain/models/CV'

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  )
}

const { optionsMock, usersGetMock, listBySessionMock } = vi.hoisted(() => ({
  optionsMock: vi.fn(),
  usersGetMock: vi.fn(),
  listBySessionMock: vi.fn(),
}))

vi.mock('@/infrastructure/services/recruitmentSessionsApi', () => ({
  recruitmentSessionsApi: {
    options: optionsMock,
  },
}))

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: () => ({
      get: usersGetMock,
      post: vi.fn(),
    }),
  },
}))

const { mockRepos } = vi.hoisted(() => ({
  mockRepos: {
    availabilityRepository: {
      listBySession: listBySessionMock,
    },
    cvRepository: {
      updateInterviewSchedule: vi.fn(),
    },
    emailTemplateRepository: {
      list: vi.fn().mockResolvedValue({ items: [] }),
      listVariables: vi.fn().mockResolvedValue([]),
    },
    interviewInvitationRepository: {
      getPreview: vi.fn().mockResolvedValue(null),
      send: vi.fn(),
    },
  },
}))

vi.mock('@/presentation/provider/RepositoriesProvider', () => ({
  useRepository: () => mockRepos,
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({
    user: { id: 'hr-1', role: 'hr', fullname: 'HR User' },
  }),
}))

function makeCv(): CVDetail {
  return {
    id: 'cv-1',
    created_at: '2026-12-12T00:00:00Z',
    updated_at: '2026-12-12T00:00:00Z',
    title: 'Backend Developer',
    summary: null,
    processing_status: 'completed',
    status: 'CV_PASSED',
    candidate: {
      id: 'cand-1',
      created_at: '2026-12-12T00:00:00Z',
      updated_at: '2026-12-12T00:00:00Z',
      full_name: 'Nguyễn Văn A',
      email: 'nva@example.com',
      phone_number: '0901234567',
      address: null,
      gender: null,
      date_of_birth: null,
      linked_in_url: null,
      github_url: null,
      portfolio_url: null,
    },
    cv_level: null,
    files: [],
    work_experiences: [],
    educations: [],
    projects: [],
    certificates: [],
    skills: [],
    languages: [],
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('loads interviewers from recruitmentSessionsApi.options without calling admin-only /api/v1/users/', async () => {
  optionsMock.mockResolvedValue({
    jds: [],
    hrs: [],
    interviewers: [
      {
        id: 'int-1',
        fullname: 'Trần Tech Lead',
        email: 'lead@example.com',
      },
    ],
  })
  listBySessionMock.mockResolvedValue([])

  renderWithQuery(
    <WeeklyScheduleCalendarModal
      isOpen={true}
      onClose={vi.fn()}
      cv={makeCv()}
      session={{
        id: 'sess-1',
        jd_id: 'jd-1',
        jd_role: 'Backend Engineer',
        jd_level: 'Middle',
        jd_skills: [],
        hiring_manager_id: 'hm-1',
        hiring_manager_name: 'HM',
        assigned_hr_id: 'hr-1',
        assigned_hr_name: 'HR',
        department_id: null,
        intake_code: 'BE-01',
        headcount: 1,
        hired_count: 0,
        pending_cv_count: 0,
        total_cv_count: 1,
        salary_min: null,
        salary_max: null,
        currency: null,
        sla_due_at: null,
        application_deadline: null,
        status: 'OPEN',
        created_at: '2026-12-12T00:00:00Z',
        updated_at: '2026-12-12T00:00:00Z',
      }}
      onSuccess={vi.fn()}
    />,
  )

  const select = screen.getByLabelText('Chọn người phỏng vấn')
  await waitFor(() => {
    expect(select.textContent).toContain('Trần Tech Lead (lead@example.com)')
  })
  expect(usersGetMock).not.toHaveBeenCalled()
})

it('does not call /api/v1/users/ when options explicitly returns an empty interviewers array and displays helper text', async () => {
  optionsMock.mockResolvedValue({
    jds: [],
    hrs: [],
    interviewers: [],
  })
  listBySessionMock.mockResolvedValue([])

  renderWithQuery(
    <WeeklyScheduleCalendarModal
      isOpen={true}
      onClose={vi.fn()}
      cv={makeCv()}
      onSuccess={vi.fn()}
    />,
  )

  expect(
    await screen.findByText(
      'Chưa có tài khoản phỏng vấn viên nào đang hoạt động.',
    ),
  ).toBeTruthy()
  expect(usersGetMock).not.toHaveBeenCalled()
})

it('parses interviewer availability slots across hours including minute rounding and highlights Khả dụng', async () => {
  const pad = (n: number) => String(n).padStart(2, '0')
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowIso = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`

  optionsMock.mockResolvedValue({
    jds: [],
    hrs: [],
    interviewers: [
      {
        id: 'int-1',
        fullname: 'Trần Tech Lead',
        email: 'lead@example.com',
      },
    ],
  })
  listBySessionMock.mockResolvedValue([
    {
      id: 'sched-1',
      user_id: 'INT-1', // verify case-insensitive UUID match
      recruitment_session_id: null,
      name: 'Lịch rảnh',
      description: null,
      timezone: 'Asia/Ho_Chi_Minh',
      status: 'active',
      created_at: '2026-12-12T00:00:00Z',
      updated_at: '2026-12-12T00:00:00Z',
      slots: [
        {
          id: 'slot-1',
          schedule_id: 'sched-1',
          slot_date: `${tomorrowIso}T00:00:00`,
          start_time: '14:00:00',
          end_time: '16:30:00', // 14:00, 15:00, 16:00 (3 hours)
          created_at: '2026-12-12T00:00:00Z',
          updated_at: '2026-12-12T00:00:00Z',
        },
      ],
    },
  ])

  const cv = makeCv()
  cv.recruitment_session_id = 'sess-from-cv'

  renderWithQuery(
    <WeeklyScheduleCalendarModal
      isOpen={true}
      onClose={vi.fn()}
      cv={cv}
      onSuccess={vi.fn()}
    />,
  )

  const select = screen.getByLabelText('Chọn người phỏng vấn')
  await waitFor(() => {
    expect(select.textContent).toContain('1 khung rảnh')
  })
  expect(listBySessionMock).toHaveBeenCalledWith(
    'sess-from-cv',
    expect.any(AbortSignal),
  )

  fireEvent.change(select, { target: { value: 'int-1' } })

  expect(await screen.findByText('Có 3 giờ rảnh')).toBeTruthy()
  expect(screen.getAllByText('Khả dụng').length).toBe(3)
})
