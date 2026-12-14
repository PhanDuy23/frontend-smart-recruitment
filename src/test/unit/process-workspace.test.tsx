import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import InvestigationPanel from '@/presentation/features/process-intelligence/InvestigationPanel'
import { choiceNames } from '@/presentation/features/process-intelligence/WorkspaceControls'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: { getAxiosInstance: () => ({ get, post }) },
}))
const session = '11111111-1111-4111-8111-111111111111'
function mount(view: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(<QueryClientProvider client={client}>{view}</QueryClientProvider>)
}
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})
describe('Recruitment Intelligence workspace', () => {
  it('distinguishes sessions sharing a title and opening date', () => {
    const common = {
      jd: 'same',
      title: 'DevOps',
      opened: '2026-10-03T12:00:00Z',
    }
    const names = choiceNames([
      { ...common, id: '11111111-a' },
      { ...common, id: '22222222-b' },
    ])
    expect(names.get('11111111-a')).not.toBe(names.get('22222222-b'))
  })
  it('opens scoped history even with older records missing session IDs', async () => {
    get.mockResolvedValue({
      data: {
        data: [
          { request: {} },
          {
            run_id: 'match',
            created_at: '2026-12-01',
            request: { objective: 'scenario', session_ids: [session] },
          },
          {
            run_id: 'other',
            created_at: '2026-12-01',
            request: { objective: 'queue', session_ids: ['other'] },
          },
        ],
      },
    })
    mount(
      <InvestigationPanel
        ids={[session]}
        peers={[]}
        openSession={vi.fn()}
      />,
    )
    const select = (await screen.findByLabelText(
      'Lượt đã lưu',
    )) as HTMLSelectElement
    expect(Array.from(select.options, (o) => o.value)).toEqual(['', 'match'])
    get.mockResolvedValueOnce({
      data: {
        data: {
          status: 'completed',
          request: { objective: 'scenario', stage: 'review' },
          result: {
            findings: [{
              title: 'Nhận định đã lưu',
              status: 'supported',
              session: 'S1',
              evidence_ref: 'E1',
              counter_refs: [],
            }],
          },
        },
      },
    })
    fireEvent.change(select, { target: { value: 'match' } })
    expect(await screen.findByText(/Nhận định đã lưu/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: /mô phỏng \(lịch sử\)/ })).toBeTruthy()
    expect(post).not.toHaveBeenCalled()
  })
})
