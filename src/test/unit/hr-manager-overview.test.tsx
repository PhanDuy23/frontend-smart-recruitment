import { afterEach, expect, it, vi, beforeEach } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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

const { get, post, listSessions } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  listSessions: vi.fn(),
}))
vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: { getAxiosInstance: () => ({ get, post }) },
}))
vi.mock('@/presentation/provider/RepositoriesProvider', () => ({
  useRepository: () => ({
    recruitmentSessionRepository: { list: listSessions },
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
  Link: ({
    children,
    to,
    params,
  }: {
    children: React.ReactNode
    to: string
    params?: { sessionId: string }
  }) => (
    <a href={params ? to.replace('$sessionId', params.sessionId) : to}>
      {children}
    </a>
  ),
}))

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  listSessions.mockReset().mockResolvedValue({ items: [] })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})
const route = 'api/v1/process-intelligence/operations'
const sessionId = '00000000-0000-0000-0000-000000000001'
const receiverId = '00000000-0000-0000-0000-000000000002'
const sourceId = '00000000-0000-0000-0000-000000000003'
const queues = {
  intake: 1,
  screen: 4,
  schedule: 0,
  interview: 0,
  offer: 0,
  reply: 0,
}
const session = {
  jd_id: 'jd1',
  updated_at: '2026-12-14T00:00:00Z',
  application_deadline: null,
  queues,
  unknown: 0,
  unmatched: 0,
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
  queues,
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
const explanation = {
  score_gap: 55,
  raw_gaps: { sessions: 2, waiting_cvs: 5, sla_pressure: 1, missing: 3 },
  met: ['sessions', 'waiting_cvs', 'missing'] as Array<
    'sessions' | 'waiting_cvs' | 'missing'
  >,
  pressure_limit: 1,
  source_reduction: 85,
  contributions: {
    sessions: 20,
    waiting_cvs: 30,
    sla_pressure: 25,
    missing: 10,
  },
  source_after: { sessions: 2, waiting_cvs: 0, sla_pressure: 0, missing: 2 },
  group_before: { sessions: 3, waiting_cvs: 9, sla_pressure: 1, missing: 3 },
  group_after: { sessions: 1, waiting_cvs: 3, sla_pressure: 1, missing: 4 },
  improvement_percent: 45.1685,
  ties: [],
}
const portfolio: Snapshot = {
  context_id: 'a'.repeat(64),
  as_of: '2026-12-15T00:00:00Z',
  sessions: [session],
  new_session_candidates: [receiverId],
  alerts: [{ ...session, id: 'risk-session', title: 'Phiên rủi ro' }],
  staff: [
    { ...work, id: sourceId, fullname: 'Mai Anh' },
    { ...choice.before, id: receiverId, fullname: choice.name },
  ],
  allocation: {
    status: 'review_transfer',
    weights: { sessions: 20, waiting_cvs: 40, sla_pressure: 30, missing: 10 },
    bounds: {
      sessions: [0, 3],
      waiting_cvs: [0, 5],
      sla_pressure: [0, 1],
      missing: [0, 4],
    },
    thresholds: {
      source_score: 70,
      receiver_score: 40,
      score_gap: 30,
      raw_gap: { sessions: 2, waiting_cvs: 5, sla_pressure: 2, missing: 3 },
    },
    spread_before: 55.625,
    eligible_count: 1,
    recommendations: [
      {
        ...choice,
        explanation,
        session_id: sessionId,
        source_hr_id: sourceId,
        rank: 1,
      },
    ],
  },
}
const { allocation_recommended: _flag, ...previewSession } = session
const preview: HandoffPlan = {
  context_id: portfolio.context_id,
  session: previewSession,
  pending_mail: choice.review.pending_mail,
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
  return client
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
  vi.restoreAllMocks()
  vi.resetAllMocks()
})

it.each(['matching', 'changed', 'incomplete'])(
  'verifies the refreshed workload before showing the result (%s)',
  async (scenario) => {
    serve()
    post.mockImplementationOnce(async () => {
      const refreshed = structuredClone(portfolio)
      refreshed.context_id = 'b'.repeat(64)
      refreshed.sessions[0].assigned_hr_id = receiverId
      Object.assign(refreshed.staff[0], {
        sessions: 2,
        near: 0,
        missing: 2,
        queues: { ...queues, intake: 0, screen: 0 },
        unknown: scenario === 'incomplete' ? 1 : 0,
      })
      if (scenario === 'changed') refreshed.staff[1].sessions = 9
      serve(refreshed)
      return { data: {} }
    })
    mount()
    const confirm = await selectProposal()
    fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
    fireEvent.click(confirm)
    await screen.findByText(/Đã bàn giao phiên/)
    if (scenario === 'matching') {
      await screen.findByText('55,63 → 30,5 điểm')
    } else if (scenario === 'changed') {
      const table = await screen.findByRole('table', { name: /So sánh trước/ })
      expect(table.querySelector('tbody tr td:last-child')?.textContent).toBe(
        '7',
      )
      expect(screen.queryByText('55,63 → 30,5 điểm')).toBeNull()
    } else {
      expect(screen.queryByText('Kết quả bàn giao')).toBeNull()
    }
  },
)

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
  expect(screen.getAllByText('-10')[0]).toBeTruthy()
  expect(screen.getByText(/40%/)).toBeTruthy()
  expect(screen.getByText(/2 Chờ gửi/)).toBeTruthy()
  expect(screen.queryByText(/0 Nháp/)).toBeNull()
  expect(screen.getByText(/tăng từ 3 lên 4/)).toBeTruthy()
  expect(screen.getByText('Chưa đạt')).toBeTruthy()
  expect(confirm.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  fireEvent.click(confirm)
  await screen.findByText(
    'Đã bàn giao phiên Backend Engineer từ Mai Anh sang Thu Hà.',
  )
  expect(screen.queryByText('Kết quả bàn giao')).toBeNull()
  expect(
    get.mock.calls.filter(([path]) => String(path).endsWith('/handoff')),
  ).toHaveLength(1)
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
    'Dữ liệu tuyển dụng đã thay đổi. Vui lòng cập nhật để xem phương án điều phối mới nhất.',
  )
  expect(confirm.disabled).toBe(true)
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Tải lại phương án' }),
  )
  expect(
    (screen.getByRole('checkbox', { name: /rà soát/ }) as HTMLInputElement)
      .checked,
  ).toBe(false)
  serve(portfolio, {
    ...preview,
    choices: [{ ...choice, version: 'b'.repeat(64) }],
  })
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại phương án' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(post).toHaveBeenCalledTimes(1)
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

it('drops a withdrawn option after a conflict without retrying confirmation', async () => {
  serve()
  post.mockRejectedValueOnce({ response: { status: 409 } })
  mount()
  const confirm = await selectProposal()
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  fireEvent.click(confirm)
  const reload = await screen.findByRole('button', {
    name: 'Tải lại phương án',
  })
  serve({
    ...portfolio,
    allocation: {
      ...portfolio.allocation!,
      status: 'keep_assignment',
      recommendations: [],
    },
  })
  fireEvent.click(reload)
  await screen.findByText(
    'Chưa có phương án điều phối ưu tiên cho nhân viên này',
  )
  expect(screen.queryByRole('button', { name: 'Xác nhận bàn giao' })).toBeNull()
  expect(post).toHaveBeenCalledTimes(1)
})

it('sends only one request while handoff is pending', async () => {
  serve()
  let finish!: () => void
  post.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ data: {} })
      }),
  )
  mount()
  const confirm = await selectProposal()
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  await waitFor(() => expect(confirm.disabled).toBe(true))
  expect(post).toHaveBeenCalledTimes(1)
  finish()
  await screen.findByText(
    'Đã bàn giao phiên Backend Engineer từ Mai Anh sang Thu Hà.',
  )
  expect(post).toHaveBeenCalledTimes(1)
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
  expect(screen.getByRole('alert').textContent).toContain(
    'email đang gửi hoặc chưa xác định',
  )
  expect(confirm.disabled).toBe(true)
  expect(post).not.toHaveBeenCalled()
})

it('shows a new blocker inside the dialog when the preview refreshes', async () => {
  serve()
  const client = mount()
  const confirm = await selectProposal()
  fireEvent.click(screen.getByRole('checkbox', { name: /rà soát/ }))
  serve(portfolio, {
    ...preview,
    choices: [
      {
        ...choice,
        confirmable: false,
        blockers: ['incomplete_session_data'],
      },
    ],
  })
  await client.invalidateQueries({ queryKey: ['session-handoff'] })
  await waitFor(() =>
    expect(screen.getByRole('dialog').textContent).toContain(
      'Phiên có hồ sơ chưa phân loại',
    ),
  )
  expect(confirm.disabled).toBe(true)
  expect(post).not.toHaveBeenCalled()
})

it.each([
  ['insufficient_data', 'Chưa đủ dữ liệu để xếp hạng phương án'],
  ['keep_assignment', 'Giữ nguyên phân công'],
] as const)('displays %s without a ranked option', async (status, message) => {
  serve({
    ...portfolio,
    allocation: { ...portfolio.allocation!, status, recommendations: [] },
  })
  mount()
  expect(await screen.findByText(new RegExp(message))).toBeTruthy()
  expect(screen.getByText('Chưa có đề xuất ưu tiên')).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: /Xem đề xuất .* của Mai Anh/ }),
  ).toBeNull()
  expect(screen.queryByRole('button', { name: /Hạng/ })).toBeNull()
})
it('supports retrying an unavailable snapshot', async () => {
  serve()
  get.mockRejectedValue(new Error('Mất kết nối'))
  mount()
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Mất kết nối',
  )
  serve()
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
      allocation: { ...allocation, recommendations },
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

it('filters Global Top 3 by source ID and preserves nonconsecutive ranks', async () => {
  const first = portfolio.allocation.recommendations[0]
  const other = {
    ...session,
    assigned_hr_id: 'other-source',
    hr_name: 'An',
    id: 'other',
    title: 'QA',
  }
  serve({
    ...portfolio,
    sessions: [session, other],
    staff: [
      ...portfolio.staff,
      { ...work, id: 'other-source', fullname: 'An' },
    ],
    allocation: {
      ...portfolio.allocation,
      eligible_count: 4,
      recommendations: [
        first,
        {
          ...first,
          rank: 2,
          session_id: other.id,
          source_hr_id: other.assigned_hr_id,
        },
        { ...first, rank: 3, id: 'another-receiver' },
        {
          ...first,
          rank: 4,
          session_id: other.id,
          source_hr_id: other.assigned_hr_id,
        },
      ],
    },
  })
  mount()
  fireEvent.click(
    await screen.findByRole('button', { name: /Xem đề xuất .* của Mai Anh/ }),
  )
  expect(
    screen.getByRole('button', { name: /Hạng 1/ }).getAttribute('aria-pressed'),
  ).toBe('true')
  expect(screen.getByRole('button', { name: /Hạng 3/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Hạng 2|Hạng 4/ })).toBeNull()
  expect(screen.getByText('Phiên đang chịu áp lực SLA')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Phiên rủi ro' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Quay lại/ }))
  fireEvent.click(
    await screen.findByRole('button', { name: /Xem đề xuất .* của An/ }),
  )
  expect(
    screen.getByRole('button', { name: /Hạng 2/ }).getAttribute('aria-pressed'),
  ).toBe('true')
  expect(
    screen.queryByRole('button', { name: /Hạng 1|Hạng 3|Hạng 4/ }),
  ).toBeNull()
})

it('shows no options from other sources for an HR with only an SLA alert', async () => {
  serve({
    ...portfolio,
    staff: [
      ...portfolio.staff,
      { ...work, id: 'other-source', fullname: 'An' },
    ],
    alerts: [
      { ...portfolio.alerts[0], assigned_hr_id: 'other-source', hr_name: 'An' },
    ],
  })
  mount()
  const sla = (
    await screen.findByRole('heading', { name: 'Phiên tuyển dụng cần chú ý' })
  ).closest('section')!
  expect(sla.textContent).not.toMatch(/Ngoài Top 3|Xem đề xuất/)
  expect(
    screen.getByRole('heading', { name: 'Nhân viên tuyển dụng cần xem xét' }),
  ).toBeTruthy()
  expect(await screen.findByText('Chưa có đề xuất ưu tiên')).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: /Xem đề xuất .* của An/ }),
  ).toBeNull()
  expect(
    screen.getByRole('button', { name: /Xem đề xuất .* của Mai Anh/ }),
  ).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: /Hạng|Xem & xác nhận/ }),
  ).toBeNull()
  expect(get.mock.calls.every(([path]) => path === route)).toBe(true)
})
it('lists staff with proposals first, then sorts each group by workload score', async () => {
  const offer = portfolio.allocation.recommendations[0]
  serve({
    ...portfolio,
    staff: [
      { ...work, id: 'high-no-proposal', fullname: 'Linh', score: 100 },
      { ...work, id: 'lower-proposal', fullname: 'An', score: 70 },
      ...portfolio.staff,
    ],
    alerts: [
      ...portfolio.alerts,
      {
        ...portfolio.alerts[0],
        id: 'high-sla',
        assigned_hr_id: 'high-no-proposal',
      },
    ],
    allocation: {
      ...portfolio.allocation,
      recommendations: [
        offer,
        { ...offer, rank: 2, source_hr_id: 'lower-proposal' },
      ],
    },
  })
  mount()
  await screen.findByRole('rowheader', { name: 'Mai Anh' })
  expect(
    screen.getAllByRole('rowheader').map((cell) => cell.textContent),
  ).toEqual(['Mai Anh', 'An', 'Linh'])
  expect(
    screen.getByRole('button', { name: 'Xem đề xuất (1) của Mai Anh' }),
  ).toBeTruthy()
})

it('requires a matching context before comparing or confirming', async () => {
  serve(portfolio, { ...preview, context_id: 'b'.repeat(64) })
  mount()
  fireEvent.click(await screen.findByRole('button', { name: /Xem đề xuất/ }))
  const refresh = await screen.findByRole('button', {
    name: 'Cập nhật dữ liệu',
  })
  expect(screen.queryByRole('button', { name: /Xem & xác nhận/ })).toBeNull()
  expect(screen.queryByText('Mức giảm dự kiến')).toBeNull()
  serve()
  fireEvent.click(refresh)
  expect(
    await screen.findByRole('button', { name: /Xem & xác nhận/ }),
  ).toBeTruthy()
  expect(post).not.toHaveBeenCalled()
})
it('shows the one-HR constraint and keeps the detail link', async () => {
  serve({
    ...portfolio,
    staff: [portfolio.staff[0]],
    allocation: {
      ...portfolio.allocation,
      status: 'keep_assignment',
      eligible_count: 0,
      recommendations: [],
    },
  })
  mount()
  expect(await screen.findByText(/Cần ít nhất hai HR/)).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Xem phiên tuyển dụng' })
      .getAttribute('href'),
  ).toBe('/recruitment-sessions/' + portfolio.alerts[0].id)
})
it('shows an exact tie from the server and an undefined percentage separately', async () => {
  const row = portfolio.allocation.recommendations[0]
  serve({
    ...portfolio,
    allocation: {
      ...portfolio.allocation,
      recommendations: [
        {
          ...row,
          explanation: {
            ...row.explanation,
            improvement_percent: null,
            ties: [{ rank: 2, criterion: 'target_hr_id' }],
          },
        },
      ],
    },
  })
  mount()
  fireEvent.click(await screen.findByRole('button', { name: /Xem đề xuất/ }))
  expect(await screen.findByText(/mã định danh HR nhận/)).toBeTruthy()
  expect(screen.getByText(/Tỷ lệ không xác định/)).toBeTruthy()
})

it('uses the server timestamp and deadline category for the countdown', async () => {
  serve({
    ...portfolio,
    alerts: [
      { ...session, deadline: 'urgent', sla_due_at: '2026-12-15T03:15:00Z' },
      {
        ...session,
        id: 'past',
        deadline: 'overdue',
        sla_due_at: '2026-12-12T00:00:00Z',
      },
      { ...session, id: 'due', deadline: 'near', sla_due_at: null },
    ],
  })
  mount()
  expect(await screen.findByText('Khẩn cấp · Còn 3 giờ')).toBeTruthy()
  expect(screen.getByText('Quá hạn 3 ngày')).toBeTruthy()
  expect(screen.getByText('Gần hạn')).toBeTruthy()
})
it('distinguishes an empty mail queue from unresolved mail and unknown counts', async () => {
  serve(portfolio, {
    ...preview,
    choices: [{ ...choice, review: { ...choice.review, pending_mail: {} } }],
  })
  mount()
  await selectProposal()
  expect(screen.getByText('Không có email cần rà soát.')).toBeTruthy()
})
it('renders each person once per comparison and marks the parties', async () => {
  serve()
  mount()
  fireEvent.click(await screen.findByRole('button', { name: /Xem đề xuất/ }))
  const chart = await screen.findByRole('group', {
    name: 'Điểm workload tương đối trước và sau',
  })
  expect(chart.textContent?.match(/Mai Anh/g)).toHaveLength(1)
  expect(chart.textContent?.match(/Thu Hà/g)).toHaveLength(1)
  expect(chart.textContent).toContain('Giao')
  expect(chart.textContent).toContain('Nhận')
})

it('filters the session table by the assigned HR and exposes unassigned sessions', async () => {
  const assigned = {
    status: 'OPEN',
    hired_count: 0,
    headcount: 1,
    created_at: new Date().toISOString(),
  }
  listSessions.mockResolvedValue({
    items: [
      {
        ...assigned,
        id: 'cloud',
        jd_role: 'Cloud Engineer',
        assigned_hr_id: sourceId,
        assigned_hr_name: 'Mai Anh',
      },
      {
        ...assigned,
        id: 'frontend',
        jd_role: 'Frontend Developer',
        assigned_hr_id: receiverId,
        assigned_hr_name: 'Thu Hà',
      },
      { ...assigned, id: 'qa', jd_role: 'QA Engineer', assigned_hr_id: null },
    ],
  })
  serve()
  mount()
  const filter = await screen.findByRole('combobox', { name: 'HR phụ trách' })
  await within(filter).findByRole('option', { name: 'Thu Hà' })
  const table = within(
    screen.getByRole('table', { name: 'Danh sách phiên tuyển dụng' }),
  )
  fireEvent.change(filter, { target: { value: receiverId } })
  expect(table.getByText('Frontend Developer')).toBeTruthy()
  expect(table.queryByText('Cloud Engineer')).toBeNull()
  expect(table.queryByText('QA Engineer')).toBeNull()
  fireEvent.change(filter, { target: { value: 'unassigned' } })
  expect(table.getByText('QA Engineer')).toBeTruthy()
  expect(table.queryByText('Frontend Developer')).toBeNull()
})
