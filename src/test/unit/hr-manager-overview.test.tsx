import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import HrManagerDashboard from '@/presentation/features/dashboard/components/HrManagerDashboard'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: { getAxiosInstance: () => ({ get }) },
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/recruitment-sessions">{children}</a>
  ),
}))

vi.mock(
  '@/presentation/features/recruitment-sessions/components/GmailSyncBar',
  () => ({ GmailSyncBar: () => null }),
)

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-responsive">{children}</div>
  ),
  BarChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-barchart">{children}</div>
  ),
  PieChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-piechart">{children}</div>
  ),
  Pie: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Cell: () => null,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
  Bar: () => null,
}))

const queues = {
  intake: 2,
  screen: 1,
  schedule: 0,
  interview: 1,
  offer: 0,
  reply: 0,
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <HrManagerDashboard />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('shows loading, error retry, and empty state using the overview layout', async () => {
  get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
    data: {
      data: {
        as_of: '2026-12-12T00:00:00Z',
        alerts: [],
        staff: [],
        sessions: [],
      },
    },
  })

  mount()

  expect(screen.getByRole('tablist', { name: 'Phân hệ điều phối tuyển dụng' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Điều phối tuyển dụng' })).toBeNull()
  expect(screen.getByRole('tab', { name: 'Giám sát tuyển dụng' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'Điều phối HR' })).toBeTruthy()
  expect(screen.getByLabelText('Chỉ số hiện tại')).toBeTruthy()
  expect(screen.getByRole('status')).toBeTruthy()
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Không tải được dữ liệu điều phối',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))

  expect(
    await screen.findByText('Không có phiên trong danh mục này.'),
  ).toBeTruthy()

  fireEvent.click(screen.getByRole('tab', { name: 'Điều phối HR' }))
  expect(
    screen.getAllByText('Chưa có tài khoản HR đang hoạt động để phân công.')
      .length,
  ).toBeGreaterThan(0)
})

it('renders process operations content in overview layout and filters alerts', async () => {
  const sessionBase = {
    intake_code: 'CODE-1',
    headcount: 2,
    accepted: 1,
    missing: 1,
    hr_name: 'Nguyễn Văn A',
    sla_due_at: '2026-12-20T00:00:00Z',
    application_deadline: '2026-12-18T00:00:00Z',
    unknown: 0,
    unmatched: 0,
    queues,
  }

  get
    .mockResolvedValueOnce({
      data: {
        data: {
          as_of: '2026-12-12T08:00:00Z',
          alerts: [],
          sessions: [
            {
              ...sessionBase,
              id: 's-bottleneck',
              title: 'Backend Engineer',
              deadline: null,
              needs_hr: false,
            },
            {
              ...sessionBase,
              id: 's-clean',
              intake_code: 'CODE-2',
              title: 'UI Designer',
              deadline: null,
              needs_hr: false,
            },
          ],
          staff: [
            {
              id: 'hr-1',
              fullname: 'Nguyễn Văn A',
              sessions: 2,
              missing: 2,
              near: 0,
              overdue: 0,
              unknown: 0,
              unmatched: 0,
              queues,
            },
          ],
          new_session_candidates: ['hr-1'],
        },
      },
    })
    .mockResolvedValueOnce({
      data: {
        data: {
          sessions: [
            {
              id: 's-bottleneck',
              jd: 'jd-1',
              title: 'Backend Engineer',
              stage_signals: [
                {
                  stage: 'review',
                  bottleneck: true,
                  old_cases: 2,
                  age: { n: 2, median: 72, p90: 80 },
                  completed: { n: 3, p90: 24 },
                },
              ],
              get_coverage: { total: 2, live_ordered: 2 },
              comparison: { anomaly: false, z: null, difference_hours: null, peers: [] },
            },
            {
              id: 's-clean',
              jd: 'jd-2',
              title: 'UI Designer',
              stage_signals: [],
              get_coverage: { total: 2, live_ordered: 2 },
              comparison: { anomaly: false, z: null, difference_hours: null, peers: [] },
            },
          ],
        },
      },
    })

  mount()

  expect(await screen.findByText('Hồ sơ chờ theo công đoạn')).toBeTruthy()
  expect(screen.getByText('Tình trạng phiên')).toBeTruthy()
  expect(screen.getByText('Danh mục phiên tuyển dụng')).toBeTruthy()

  await waitFor(() => {
    expect(screen.getByText('Bằng chứng từ nhật ký')).toBeTruthy()
  })

  expect(screen.getByText('UI Designer')).toBeTruthy()

  fireEvent.change(screen.getByRole('combobox', { name: 'Lọc phiên' }), {
    target: { value: 'alert' },
  })

  expect(screen.queryByText('UI Designer')).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Điều tra bằng AI' }),
  ).toBeTruthy()

  fireEvent.click(screen.getByRole('tab', { name: 'Điều phối HR' }))
  expect(screen.getByText('Khối lượng công việc HR')).toBeTruthy()
  expect(screen.getByText('Danh sách HR phụ trách')).toBeTruthy()
})

it('keeps deadline alerts visible when the journal is unavailable', async () => {
  get
    .mockResolvedValueOnce({
      data: {
        data: {
          as_of: '2026-12-12T08:00:00Z',
          alerts: [],
          staff: [],
          sessions: [
            {
              id: 's-overdue',
              title: 'Phiên quá hạn',
              intake_code: 'CODE-9',
              deadline: 'overdue',
              needs_hr: false,
              headcount: 1,
              accepted: 0,
              missing: 1,
              hr_name: null,
              sla_due_at: null,
              application_deadline: null,
              unknown: 0,
              unmatched: 0,
              queues,
            },
          ],
        },
      },
    })
    .mockRejectedValueOnce(new Error('journal unavailable'))

  mount()

  expect(await screen.findByText(/Chưa đọc được nhật ký/)).toBeTruthy()
  expect(screen.getAllByText('Phiên quá hạn').length).toBeGreaterThan(0)
})
