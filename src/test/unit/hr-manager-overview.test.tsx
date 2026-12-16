import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import HrManagerDashboard from '@/presentation/features/dashboard/components/HrManagerDashboard'
import type {
  HandoffPlan,
  Snapshot,
  Workload,
} from '@/presentation/features/process-intelligence/allocationModel'

vi.mock(
  '@/presentation/features/recruitment-sessions/components/GmailSyncBar',
  () => ({ GmailSyncBar: () => null }),
)

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: { getAxiosInstance: () => ({ get, post }) },
}))
vi.mock('@/di/RepositoriesProvider', () => ({
  useRepository: () => ({
    recruitmentSessionRepository: { list: async () => ({ items: [] }) },
  }),
}))
vi.mock('@/infrastructure/services/hrManagerJdApi', () => ({
  hrManagerJdApi: { list: async () => ({ items: [] }) },
}))
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open')
}
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/recruitment-sessions">{children}</a>
  ),
}))

const route = 'api/v1/process-intelligence/operations'
const sessionId = '00000000-0000-0000-0000-000000000001'
const receiverId = '00000000-0000-0000-0000-000000000002'
const sourceId = '00000000-0000-0000-0000-000000000003'
const session = {
  id: sessionId,
  assigned_hr_id: sourceId,
  title: 'Backend Engineer',
  intake_code: 'CV-01',
  hr_name: 'Mai Anh',
  deadline: 'near' as const,
  sla_due_at: '2026-12-19T00:00:00Z',
  headcount: 3,
  accepted: 1,
  missing: 2,
  needs_hr: false,
  allocation_recommended: true,
}
const work: Workload = {
  sessions: 3,
  queues: { intake: 1, screen: 4 },
  near: 1,
  overdue: 0,
  missing: 4,
  unknown: 0,
  unmatched: 0,
  score: 75,
}
const choice = {
  id: receiverId,
  name: 'Thu Hà',
  before: { ...work, score: 20 },
  after: { ...work, score: 105 },
  source_after_score: -10,
  suggested: true,
  confirmable: true,
  blockers: [],
  improvement: 25.125,
  spread_after: 30.5,
  review: { interviews: 1, offers: 0, pending_mail: { QUEUED: 2 } },
  version: 'a'.repeat(64),
}
const portfolio: Snapshot = {
  as_of: '2026-12-15T00:00:00Z',
  sessions: [session],
  alerts: [{ ...session, id: 'risk-session', title: 'Phiên rủi ro' }],
  staff: [{ ...work, id: sourceId, fullname: 'Mai Anh' }],
  allocation: {
    status: 'review_transfer',
    weights: { sessions: 20, waiting_cvs: 40, sla_pressure: 30, missing: 10 },
    spread_before: 55.625,
    recommendations: [
      { ...choice, session_id: sessionId, source_hr_id: sourceId, rank: 1 },
    ],
  },
}
const preview: HandoffPlan = {
  session,
  source: work,
  after_source: { ...work, score: -10 },
  spread_before: 55.625,
  recommendation: 'review_transfer',
  choices: [choice],
}

function serve(data: Snapshot = portfolio, detail: HandoffPlan = preview) {
  get.mockImplementation((path: string) => {
    if (path === route) return Promise.resolve({ data: { data } })
    if (path === `${route}/${sessionId}/handoff`) {
      return Promise.resolve({ data: { data: detail } })
    }
    throw new Error(`Unexpected API ${path}`)
  })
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

async function selectProposal() {
  fireEvent.click(await screen.findByRole('button', { name: /Xem đề xuất/ }))
  fireEvent.click(await screen.findByRole('button', { name: /Xem & xác nhận/ }))
  return screen.findByRole('button', {
    name: 'Xác nhận bàn giao',
  }) as Promise<HTMLButtonElement>
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('displays the backend recommendation and confirms the reviewed version', async () => {
  serve()
  post.mockResolvedValue({ data: {} })
  mount()
  expect(screen.getByRole('status').textContent).toContain('Đang tải')
  const confirm = await selectProposal()
  expect(
    screen.getAllByText('25,13 điểm', { exact: false }).length,
  ).toBeGreaterThan(0)
  expect(screen.getAllByText('105')[0]).toBeTruthy()
  expect(screen.getByText('-10')).toBeTruthy()
  expect(screen.getByText(/40%/)).toBeTruthy()
  expect(confirm.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  fireEvent.click(confirm)
  await screen.findByText('Đã cập nhật HR phụ trách phiên tuyển dụng.')
  expect(post).toHaveBeenCalledWith(`${route}/${sessionId}/handoff`, {
    hr_id: receiverId,
    version: 'a'.repeat(64),
    reviewed: true,
  })
})

it('requires the manager to fetch and review a fresh version after a conflict', async () => {
  serve()
  post
    .mockRejectedValueOnce({ error: { status: 409 } })
    .mockResolvedValue({ data: {} })
  mount()
  const confirm = await selectProposal()
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  fireEvent.click(confirm)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Dữ liệu đã thay đổi',
  )
  expect(confirm.disabled).toBe(true)
  serve(portfolio, {
    ...preview,
    choices: [{ ...choice, version: 'b'.repeat(64) }],
  })
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại phương án' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(confirm.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  fireEvent.click(confirm)
  await waitFor(() =>
    expect(post).toHaveBeenLastCalledWith(`${route}/${sessionId}/handoff`, {
      hr_id: receiverId,
      version: 'b'.repeat(64),
      reviewed: true,
    }),
  )
})

it('shows the backend blocker and disables handoff', async () => {
  serve(portfolio, {
    ...preview,
    choices: [
      {
        ...choice,
        confirmable: false,
        suggested: false,
        blockers: ['unresolved_outbound_email'],
      },
    ],
  })
  mount()
  fireEvent.click(await screen.findByRole('button', { name: /Xem đề xuất/ }))
  const confirm = (await screen.findByRole('button', {
    name: /Xem & xác nhận/,
  })) as HTMLButtonElement
  expect(screen.getByText(/email đang gửi hoặc chưa xác định/)).toBeTruthy()
  expect(confirm.disabled).toBe(true)
  expect(post).not.toHaveBeenCalled()
})

it.each([
  ['insufficient_data', 'Chưa đủ dữ liệu để xếp hạng phương án'],
  ['keep_assignment', 'Giữ nguyên phân công'],
] as const)(
  'displays %s without a transfer action',
  async (status, message) => {
    serve({
      ...portfolio,
      allocation: { ...portfolio.allocation!, status, recommendations: [] },
    })
    mount()
    expect(await screen.findByText(new RegExp(message))).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Xem đề xuất/ })).toBeNull()
  },
)
it('supports retrying an unavailable snapshot', async () => {
  serve()
  get.mockRejectedValueOnce(new Error('Mất kết nối'))
  mount()
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Mất kết nối',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(
    await screen.findByRole('button', { name: /Xem đề xuất/ }),
  ).toBeTruthy()
})

it.each([1, 2, 3, 5])(
  'opens the first of %i ranked options and labels alternatives',
  async (count) => {
    const allocation = portfolio.allocation!
    const recommendations = Array.from({ length: count }, (_, i) => ({
      ...allocation.recommendations[0],
      id: i ? 'alternative-' + i : receiverId,
      rank: i + 1,
    }))
    serve({
      ...portfolio,
      allocation: { ...allocation, recommendations: recommendations.reverse() },
    })
    mount()
    fireEvent.click(await screen.findByRole('button', { name: /Xem đề xuất/ }))
    const first = await screen.findByRole('button', {
      name: /Hạng 1 · Đề xuất ưu tiên/,
    })
    expect(first.getAttribute('aria-pressed')).toBe('true')
    expect(
      screen.queryAllByRole('button', { name: /Phương án thay thế/ }),
    ).toHaveLength(Math.min(count, 3) - 1)
  },
)
