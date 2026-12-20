import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode } from 'react'
import InterviewSchedulePage from '@/presentation/features/interviews/InterviewSchedulePage'
import OfferManagementPage from '@/presentation/features/offers/OfferManagementPage'
import { OfferRepositoryImpl } from '@/infrastructure/repositories/OfferRepositoryImpl'

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  )
}

function openAdvancedFilter() {
  fireEvent.click(screen.getByLabelText('Bộ lọc nâng cao'))
}

async function pickAllSessionsInDrawer() {
  fireEvent.click(screen.getByLabelText('Chọn phiên tuyển dụng'))
  fireEvent.click(
    await screen.findByRole('option', {
      name: /Tất cả phiên tuyển dụng/,
    }),
  )
}

function applyAdvancedFilter() {
  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }))
}

async function selectSessionInDrawer(sessionPattern: RegExp) {
  fireEvent.click(screen.getByLabelText('Chọn phiên tuyển dụng'))
  fireEvent.click(
    await screen.findByRole('option', { name: sessionPattern }),
  )
}

const { postMock, getMock, listSessionsMock, listMineAvailMock } = vi.hoisted(
  () => ({
    postMock: vi.fn(),
    getMock: vi.fn(),
    listSessionsMock: vi.fn(),
    listMineAvailMock: vi.fn(),
  }),
)

const mockRepositories = vi.hoisted(() => ({
  recruitmentSessionRepository: { list: listSessionsMock },
  availabilityRepository: { listMine: listMineAvailMock },
  cvRepository: {
    updateCvStatus: vi.fn(),
    downloadCvFile: vi.fn(),
  },
  offerRepository: null as unknown as ReturnType<typeof OfferRepositoryImpl>,
}))

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: () => ({
      post: postMock,
      get: getMock,
    }),
  },
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({
    user: { id: 'hr-1', role: 'hr', fullname: 'HR User' },
  }),
}))

vi.mock('@/di/RepositoriesProvider', () => ({
  useRepository: () => {
    if (!mockRepositories.offerRepository) {
      mockRepositories.offerRepository = OfferRepositoryImpl()
    }
    return mockRepositories
  },
}))

vi.mock('@/presentation/features/cv/components/CVDetailModal', () => ({
  default: () => null,
}))
vi.mock(
  '@/presentation/features/interviews/components/WeeklyScheduleCalendarModal',
  () => ({
    WeeklyScheduleCalendarModal: () => null,
  }),
)
vi.mock(
  '@/presentation/features/interviews/components/SendInterviewInvitationModal',
  () => ({
    SendInterviewInvitationModal: () => null,
  }),
)
vi.mock(
  '@/presentation/features/interviews/components/InterviewEvaluationModal',
  () => ({
    InterviewEvaluationModal: () => null,
  }),
)
vi.mock('@/presentation/components/modal/ChangeCvStatusModal', () => ({
  ChangeCvStatusModal: () => null,
}))
vi.mock('@/presentation/features/offers/components/SetOfferModal', () => ({
  SetOfferModal: () => null,
}))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('Interview & Offer default filters and optimized queries', () => {
  it('InterviewSchedulePage defaults to WAITING_SCHEDULE, queries ALL in 1 request without expand=full hydration', async () => {
    listSessionsMock.mockResolvedValue({
      items: [
        { id: 's-1', intake_code: 'BE-1', jd_role: 'Backend', status: 'OPEN' },
        { id: 's-2', intake_code: 'FE-1', jd_role: 'Frontend', status: 'OPEN' },
      ],
      total: 2,
    })
    listMineAvailMock.mockResolvedValue([])
    postMock.mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            id: 'cv-waiting',
            recruitment_session_id: 's-1',
            title: 'Backend Engineer',
            status: 'CV_PASSED',
            interview_schedule: null,
            candidate: { full_name: 'Nguyen Van Cho', email: 'cho@example.com' },
          },
          {
            id: 'cv-scheduled',
            recruitment_session_id: 's-2',
            title: 'Frontend Engineer',
            status: 'CV_PASSED',
            interview_schedule: '2026-12-20T09:00:00Z',
            candidate: { full_name: 'Tran Van Lich', email: 'lich@example.com' },
          },
        ],
        pagination: { total: 2, page: 1, page_size: 100 },
      },
    })

    renderWithQuery(<InterviewSchedulePage />)

    await waitFor(() => {
      expect(listSessionsMock).toHaveBeenCalledTimes(1)
    })

    expect(screen.getByText('Trạng thái: Chờ đặt lịch')).toBeTruthy()

    openAdvancedFilter()
    await pickAllSessionsInDrawer()
    applyAdvancedFilter()

    expect(await screen.findByText('Nguyen Van Cho')).toBeTruthy()
    expect(screen.queryByText('Tran Van Lich')).toBeNull()

    expect(postMock).toHaveBeenCalledTimes(1)
    const [endpoint, body] = postMock.mock.calls[0]
    expect(endpoint).toBe('api/v1/cvs/filter')
    expect(body.expand).toBe('basic')
    expect(body.recruitment_session_id).toBeUndefined()
    expect(body.cv?.statuses).toContain('CV_PASSED')
    expect(body.cv?.statuses).not.toContain('ARCHIVED')
    expect(body.cv?.statuses).not.toContain('CV_FAILED')

    openAdvancedFilter()
    await selectSessionInDrawer(/#BE-1/)
    applyAdvancedFilter()
    await waitFor(() => {
      expect(postMock).toHaveBeenCalledTimes(2)
    })

    openAdvancedFilter()
    await pickAllSessionsInDrawer()
    applyAdvancedFilter()
    expect(await screen.findByText('Nguyen Van Cho')).toBeTruthy()
    expect(postMock).toHaveBeenCalledTimes(2)
  })

  it('OfferManagementPage defaults to INTERVIEW_PASSED and queries backend with INTERVIEW_PASSED/HIRED filter', async () => {
    listSessionsMock.mockResolvedValue({
      items: [
        { id: 's-1', intake_code: 'BE-1', jd_role: 'Backend', status: 'OPEN' },
        { id: 's-2', intake_code: 'FE-1', jd_role: 'Frontend', status: 'OPEN' },
      ],
      total: 2,
    })
    postMock.mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            id: 'cv-passed',
            recruitment_session_id: 's-1',
            title: 'Backend Engineer',
            status: 'INTERVIEW_PASSED',
            candidate: { full_name: 'Le Dat PV', email: 'dat@example.com' },
          },
          {
            id: 'cv-hired',
            recruitment_session_id: 's-1',
            title: 'Backend Engineer',
            status: 'HIRED',
            candidate: { full_name: 'Pham Da Tuyen', email: 'tuyen@example.com' },
          },
        ],
        pagination: { total: 2, page: 1, page_size: 100 },
      },
    })
    getMock.mockResolvedValue({
      data: { success: true, data: [], pagination: { total: 0, page: 1, page_size: 100 } },
    })

    renderWithQuery(<OfferManagementPage />)

    await waitFor(() => {
      expect(listSessionsMock).toHaveBeenCalledTimes(1)
    })

    expect(screen.getByText('Hồ sơ: Đã đạt phỏng vấn')).toBeTruthy()

    openAdvancedFilter()
    await pickAllSessionsInDrawer()
    applyAdvancedFilter()

    expect(await screen.findByText('Le Dat PV')).toBeTruthy()
    expect(screen.queryByText('Pham Da Tuyen')).toBeNull()

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock.mock.calls[0][1].cv?.statuses).toEqual([
      'INTERVIEW_PASSED',
      'HIRED',
    ])
    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock.mock.calls[0][1]?.params?.session_id).toBe('s-1')

    openAdvancedFilter()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Đã đạt phỏng vấn' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Đã tuyển' }))
    applyAdvancedFilter()

    expect(await screen.findByText('Pham Da Tuyen')).toBeTruthy()
    expect(postMock).toHaveBeenCalledTimes(1)
  })
})