import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import RecruitmentOperations from '@/presentation/features/process-intelligence/RecruitmentOperations'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: { getAxiosInstance: () => ({ get }) },
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/recruitment-sessions">{children}</a>
  ),
}))
const empty = {
  data: {
    data: {
      as_of: '2026-12-12T00:00:00Z',
      alerts: [],
      staff: [],
      sessions: [],
    },
  },
}
const queues = {
  intake: 0,
  screen: 0,
  schedule: 0,
  interview: 0,
  offer: 0,
  reply: 0,
}
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <RecruitmentOperations />
    </QueryClientProvider>,
  )
}
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})
it('distinguishes loading, failed reads, then a confirmed empty portfolio', async () => {
  get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
    data: { data: { ...empty.data.data, sessions: undefined } },
  })
  mount()
  expect(screen.getByRole('status')).toBeTruthy()
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Không tải được dữ liệu',
  )
  expect(screen.queryByText(/chưa có cảnh báo/i)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Làm mới/ }))
  expect(await screen.findByText(/Không có phiên trong danh mục/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Điều phối HR' }))
  expect(screen.getByText(/Chưa có tài khoản HR/)).toBeTruthy()
  expect(get.mock.calls.map((c) => c[0])).toEqual(
    Array(2).fill('api/v1/process-intelligence/operations'),
  )
})

it('promotes a session found only in the journal and keeps recent waits out of alerts', async () => {
  const base = {
    title: 'Phiên tích hợp',
    id: 'old',
    deadline: null,
    needs_hr: false,
    headcount: 1,
    accepted: 0,
    missing: 1,
    queues,
  }
  get
    .mockResolvedValueOnce({
      data: {
        data: {
          ...empty.data.data,
          sessions: [base, { ...base, title: 'Hồ sơ mới đến', id: 'new' }],
        },
      },
    })
    .mockResolvedValueOnce({
      data: {
        data: {
          sessions: [
            {
              id: 'old',
              stage_signals: [
                {
                  stage: 'review',
                  bottleneck: true,
                  age: { n: 3, median: 72, p90: 72 },
                },
              ],
              get_coverage: { total: 3, live_ordered: 3 },
              comparison: { anomaly: null },
            },
            {
              id: 'new',
              stage_signals: [{ bottleneck: false }],
              get_coverage: { total: 3, live_ordered: 3 },
              comparison: { anomaly: false },
            },
          ],
        },
      },
    })
  mount()
  expect(
    await screen.findByRole('button', { name: /Phiên tích hợp.*Điểm nghẽn/ }),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: /Hồ sơ mới đến/ })).toBeTruthy()
  fireEvent.change(screen.getByRole('combobox', { name: 'Lọc phiên' }), {
    target: { value: 'alert' },
  })
  expect(screen.queryByRole('button', { name: /Hồ sơ mới đến/ })).toBeNull()
})
it('keeps deadline alerts visible when the journal is unavailable', async () => {
  get
    .mockResolvedValueOnce({
      data: {
        data: {
          ...empty.data.data,
          sessions: [
            {
              title: 'Phiên quá hạn',
              id: 's',
              deadline: 'overdue',
              needs_hr: false,
              queues,
              accepted: 0,
              headcount: 1,
            },
          ],
        },
      },
    })
    .mockRejectedValueOnce(new Error('journal unavailable'))
  mount()
  expect(await screen.findByText(/Chưa đọc được nhật ký/)).toBeTruthy()
  expect(screen.getByRole('button', { name: /Phiên quá hạn/ })).toBeTruthy()
})
