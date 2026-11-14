import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GmailIntakePage from '@/presentation/features/email-cv/GmailIntakePage'

const mocks = vi.hoisted(() => ({
  role: 'hr_manager',
  list: vi.fn(),
  detail: vi.fn(),
  sessions: vi.fn(),
  decide: vi.fn(),
  file: vi.fn(),
  sync: vi.fn(),
  connection: vi.fn(),
  start: vi.fn(),
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({ user: { role: { name: mocks.role } } }),
}))

vi.mock('@/infrastructure/services/gmailApi', () => ({
  gmailApi: {
    sync: mocks.sync,
    connection: mocks.connection,
    start: mocks.start,
  },
  intakeApi: {
    list: mocks.list,
    detail: mocks.detail,
    sessions: mocks.sessions,
    decide: mocks.decide,
    file: mocks.file,
  },
  gmailError: () => 'Yêu cầu thất bại',
}))

const item = {
  id: 'a'.repeat(64),
  sender: 'candidate@example.invalid',
  subject: '[BE001] CV',
  filename: 'Candidate.pdf',
  recipients: ['jobs+be001@example.invalid'],
  cv_id: 'cv-1',
  recruitment_session_id: null,
  position: null,
  intake_code: null,
  intake_status: 'UNCLASSIFIED',
  routing_reason: 'MISSING_CODE',
  imported_at: '2026-10-28T02:00:00Z',
  history: [],
}

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <GmailIntakePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.role = 'hr_manager'
  mocks.connection.mockResolvedValue({
    configured: true,
    connected: true,
    mailbox: 'jobs@example.invalid',
    requires_reconnect: false,
  })
  mocks.sessions.mockResolvedValue([
    {
      id: 'session-1',
      position: 'Backend',
      intake_code: 'be001',
      hr_email: 'hr@example.invalid',
    },
  ])
  mocks.list.mockResolvedValue({
    items: [item],
    total: 1,
    page: 1,
    page_size: 20,
  })
  mocks.detail.mockResolvedValue(item)
  mocks.decide.mockResolvedValue({
    ...item,
    intake_status: 'INVALID',
    history: [
      {
        action: 'reject',
        reason: 'File thiếu nội dung',
        actor_id: 'manager-1',
        session_id: null,
        created_at: '2026-10-28T02:00:00Z',
      },
    ],
  })
})

describe('HR Manager unclassified CV review workspace', () => {
  it('requires Gmail reconnect only when backend connection is invalid', async () => {
    mocks.connection.mockResolvedValue({
      configured: true,
      connected: false,
      mailbox: 'jobs@example.invalid',
      requires_reconnect: true,
    })
    mocks.start.mockResolvedValue({
      authorization_url: 'https://accounts.google.com/test',
      expires_in: 600,
    })
    const popup = { location: { href: '' }, close: vi.fn(), opener: null }
    const open = vi
      .spyOn(window, 'open')
      .mockReturnValue(popup as unknown as Window)
    try {
      mount()
      const button = await screen.findByRole('button', {
        name: 'Kết nối lại Gmail',
      })
      expect(
        screen
          .getByRole('button', { name: /Quét mail mới/ })
          .hasAttribute('disabled'),
      ).toBe(true)
      fireEvent.click(button)
      await waitFor(() => expect(mocks.start).toHaveBeenCalledOnce())
      await waitFor(() =>
        expect(popup.location.href).toBe('https://accounts.google.com/test'),
      )
    } finally {
      open.mockRestore()
    }
  })
  it('scans Gmail on demand then refreshes the stored CV list and follows pages', async () => {
    mocks.sync
      .mockResolvedValueOnce({
        messages_scanned: 10,
        imported: 1,
        skipped: 9,
        failed: 0,
        items: [],
        next_page_token: 'next-1',
      })
      .mockResolvedValueOnce({
        messages_scanned: 2,
        imported: 0,
        skipped: 2,
        failed: 0,
        items: [],
        next_page_token: null,
      })
    mount()
    await screen.findByText('Candidate.pdf')
    const calls = mocks.list.mock.calls.length
    fireEvent.click(screen.getByRole('button', { name: /Quét mail mới/ }))
    await screen.findByText('10 thư đã quét')
    expect(mocks.sync).toHaveBeenCalledWith(10, undefined)
    await waitFor(() =>
      expect(mocks.list.mock.calls.length).toBeGreaterThan(calls),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Quét tiếp các thư còn lại' }),
    )
    await waitFor(() =>
      expect(mocks.sync).toHaveBeenLastCalledWith(10, 'next-1'),
    )
    await screen.findByText('2 thư đã quét')
  })

  it('shows scan errors without removing the existing CV list', async () => {
    mocks.sync.mockRejectedValue(new Error('offline'))
    mount()
    await screen.findByText('Candidate.pdf')
    fireEvent.click(screen.getByRole('button', { name: /Quét mail mới/ }))
    await screen.findByRole('alert')
    expect(screen.getByText('Candidate.pdf')).toBeTruthy()
    expect(
      screen
        .getByRole('button', { name: /Quét mail mới/ })
        .hasAttribute('disabled'),
    ).toBe(false)
  })

  it('keeps non-manager accounts outside the queue', () => {
    mocks.role = 'hr'
    mount()
    expect(screen.getByText('Chức năng dành cho HR Manager')).toBeTruthy()
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it('loads queue requests by view and applies status filters', async () => {
    mount()
    await screen.findByText('Candidate.pdf')
    fireEvent.change(screen.getByLabelText('Lọc trạng thái tiếp nhận'), {
      target: { value: 'UNCLASSIFIED' },
    })
    await waitFor(() =>
      expect(mocks.list).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'UNCLASSIFIED',
          view: 'needs_attention',
        }),
        expect.anything(),
      ),
    )
  })

  it('requires rejection reason and persists the invalid decision', async () => {
    mount()
    fireEvent.click(await screen.findByText('Candidate.pdf'))
    const dialog = await screen.findByRole('dialog')
    const reject = await within(dialog).findByRole('button', {
      name: 'Đánh dấu không hợp lệ',
    })
    expect((reject as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(
      within(dialog).getByLabelText('Ghi chú / lý do không hợp lệ'),
      { target: { value: 'File thiếu nội dung' } },
    )
    fireEvent.click(reject)
    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith(item.id, {
        action: 'reject',
        reason: 'File thiếu nội dung',
      }),
    )
    await within(dialog).findByText('Đã đánh dấu CV không hợp lệ.')
  })

  it('assigns an unclassified CV to an open session and transfers to HR', async () => {
    mocks.decide.mockResolvedValueOnce({
      ...item,
      recruitment_session_id: 'session-1',
      position: 'Backend',
      intake_code: 'be001',
      intake_status: 'PENDING_REVIEW',
    })
    mount()
    fireEvent.click(await screen.findByText('Candidate.pdf'))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(
      await within(dialog).findByLabelText('Gán / chuyển phiên tuyển dụng'),
      { target: { value: 'session-1' } },
    )
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Chuyển vào phiên tuyển dụng',
      }),
    )
    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith(item.id, {
        action: 'assign',
        reason: '',
        session_id: 'session-1',
      }),
    )
    await within(dialog).findByText(
      'Đã gán phiên tuyển dụng và chuyển hồ sơ cho HR phụ trách.',
    )
  })
})
