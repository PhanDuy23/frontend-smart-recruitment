import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import HrKpiReportPage from '@/presentation/features/reports/HrKpiReportPage'
import type { HrKpiReport } from '@/infrastructure/services/hrmAnalyticsApi'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: { getAxiosInstance: () => ({ get }) },
}))

function makeReport(overrides?: Partial<HrKpiReport>): HrKpiReport {
  return {
    generated_at: '2026-12-12T10:00:00Z',
    month: '2026-12',
    timezone: 'Asia/Ho_Chi_Minh',
    selected_hr_id: null,
    hr_options: [
      {
        id: 'hr-1',
        fullname: 'Nguyễn Văn A',
        email: 'hra@example.com',
        is_active: true,
      },
      {
        id: 'hr-2',
        fullname: 'Trần Thị B',
        email: 'hrb@example.com',
        is_active: true,
      },
    ],
    summary: {
      activity: {
        cv_screened: 24,
        candidates_contacted: 15,
        interviews_scheduled: 9,
        interviews_evaluated: 7,
      },
      outcome: {
        interview_passed: 5,
        offers_sent: 4,
        offers_accepted: 3,
        hired: 2,
      },
      rates: {
        interview_pass_rate: 71.4,
        offer_accept_rate: 75.0,
      },
    },
    by_hr: [
      {
        hr_id: 'hr-1',
        fullname: 'Nguyễn Văn A',
        email: 'hra@example.com',
        is_active: true,
        activity: {
          cv_screened: 14,
          candidates_contacted: 10,
          interviews_scheduled: 6,
          interviews_evaluated: 5,
        },
        outcome: {
          interview_passed: 4,
          offers_sent: 3,
          offers_accepted: 2,
          hired: 2,
        },
        rates: {
          interview_pass_rate: 80.0,
          offer_accept_rate: 66.7,
        },
      },
      {
        hr_id: 'hr-2',
        fullname: 'Trần Thị B',
        email: 'hrb@example.com',
        is_active: true,
        activity: {
          cv_screened: 10,
          candidates_contacted: 5,
          interviews_scheduled: 3,
          interviews_evaluated: 2,
        },
        outcome: {
          interview_passed: 1,
          offers_sent: 1,
          offers_accepted: 1,
          hired: 0,
        },
        rates: {
          interview_pass_rate: 50.0,
          offer_accept_rate: 100.0,
        },
      },
    ],
    ...overrides,
  }
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <HrKpiReportPage />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('shows loading, error retry, and renders both Activity and Outcome KPI groups', async () => {
  get
    .mockRejectedValueOnce(new Error('network error'))
    .mockResolvedValueOnce({ data: { data: makeReport() } })

  mount()

  expect(screen.getByRole('status')).toBeTruthy()
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Không thể tải dữ liệu báo cáo KPI',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))

  expect(
    await screen.findByText('Nhóm 1: KPI hoạt động (Activity-based)'),
  ).toBeTruthy()
  expect(
    screen.getByText('Nhóm 2: KPI kết quả tuyển dụng (Outcome-based)'),
  ).toBeTruthy()

  // Activity cards
  const activitySection = screen.getByRole('region', {
    name: 'Nhóm 1: KPI hoạt động (Activity-based)',
  })
  expect(within(activitySection).getByText('Số CV đã sàng lọc')).toBeTruthy()
  expect(within(activitySection).getByText('24')).toBeTruthy()
  expect(within(activitySection).getByText('Số ứng viên đã liên hệ')).toBeTruthy()
  expect(within(activitySection).getByText('15')).toBeTruthy()
  expect(
    within(activitySection).getByText('Số lịch phỏng vấn đã điều phối'),
  ).toBeTruthy()
  expect(within(activitySection).getByText('9')).toBeTruthy()
  expect(
    within(activitySection).getByText('Số đánh giá phỏng vấn đã hoàn thành'),
  ).toBeTruthy()
  expect(within(activitySection).getByText('7')).toBeTruthy()

  // Outcome cards + rate pills
  const outcomeSection = screen.getByRole('region', {
    name: 'Nhóm 2: KPI kết quả tuyển dụng (Outcome-based)',
  })
  expect(
    within(outcomeSection).getByText('Số ứng viên đạt vòng phỏng vấn'),
  ).toBeTruthy()
  expect(within(outcomeSection).getByText('5')).toBeTruthy()
  expect(within(outcomeSection).getByText('Số ứng viên nhận Offer')).toBeTruthy()
  expect(within(outcomeSection).getByText('4')).toBeTruthy()
  expect(
    within(outcomeSection).getByText('Số ứng viên chấp nhận Offer'),
  ).toBeTruthy()
  expect(within(outcomeSection).getByText('3')).toBeTruthy()
  expect(
    within(outcomeSection).getByText('Số ứng viên chính thức được tuyển dụng'),
  ).toBeTruthy()
  expect(within(outcomeSection).getByText('2')).toBeTruthy()
  expect(within(outcomeSection).getByText('Tỷ lệ đạt PV: 71.4%')).toBeTruthy()
  expect(within(outcomeSection).getByText('Tỷ lệ nhận Offer: 75%')).toBeTruthy()
  expect(screen.queryByText('So sánh KPI theo từng HR')).toBeNull()

  // Search filter in detail table
  const searchInput = screen.getByLabelText('Tìm kiếm HR')
  fireEvent.change(searchInput, { target: { value: 'hrb@example.com' } })
  expect(screen.queryByText('hra@example.com')).toBeNull()
  expect(screen.getByText('hrb@example.com')).toBeTruthy()

  // Export Excel download trigger
  const createObjectURL = vi.fn(() => 'blob:kpi-export')
  const revokeObjectURL = vi.fn()
  Object.defineProperty(URL, 'createObjectURL', {
    value: createObjectURL,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: revokeObjectURL,
    configurable: true,
    writable: true,
  })
  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }))
  expect(createObjectURL).toHaveBeenCalledTimes(1)
  expect(clickSpy).toHaveBeenCalledTimes(1)
  clickSpy.mockRestore()
})

it('refetches with month and hr_id when filters or table row change', async () => {
  const initialReport = makeReport()
  const novReport = makeReport({
    month: '2026-11',
    summary: {
      activity: {
        cv_screened: 12,
        candidates_contacted: 8,
        interviews_scheduled: 4,
        interviews_evaluated: 3,
      },
      outcome: {
        interview_passed: 2,
        offers_sent: 2,
        offers_accepted: 1,
        hired: 1,
      },
      rates: {
        interview_pass_rate: 66.7,
        offer_accept_rate: 50.0,
      },
    },
  })
  const hr1Report = makeReport({
    month: '2026-11',
    selected_hr_id: 'hr-1',
    summary: {
      activity: {
        cv_screened: 14,
        candidates_contacted: 10,
        interviews_scheduled: 6,
        interviews_evaluated: 5,
      },
      outcome: {
        interview_passed: 4,
        offers_sent: 3,
        offers_accepted: 2,
        hired: 2,
      },
      rates: {
        interview_pass_rate: 80.0,
        offer_accept_rate: 66.7,
      },
    },
    by_hr: [initialReport.by_hr[0]],
  })

  get
    .mockResolvedValueOnce({ data: { data: initialReport } })
    .mockResolvedValueOnce({ data: { data: novReport } })
    .mockResolvedValueOnce({ data: { data: hr1Report } })

  mount()

  await screen.findByText('Nhóm 1: KPI hoạt động (Activity-based)')

  const monthInput = screen.getByLabelText('Chọn tháng')
  fireEvent.change(monthInput, { target: { value: '2026-11' } })

  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      'api/v1/dashboard/hr-manager/kpi-report',
      expect.objectContaining({
        params: { month: '2026-11' },
      }),
    )
  })
  await screen.findByText('12')

  const hrSelect = screen.getByLabelText('Chọn HR')
  fireEvent.change(hrSelect, { target: { value: 'hr-1' } })

  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      'api/v1/dashboard/hr-manager/kpi-report',
      expect.objectContaining({
        params: { month: '2026-11', hr_id: 'hr-1' },
      }),
    )
  })

  expect(
    await screen.findByText(/Tháng 2026-11 · Nguyễn Văn A/),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Xem tất cả HR' })).toBeTruthy()
})
