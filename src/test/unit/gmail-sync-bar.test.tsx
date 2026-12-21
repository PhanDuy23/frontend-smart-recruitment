import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { GmailSyncBar } from '@/presentation/features/recruitment-sessions/components/GmailSyncBar'

const { connectionMock, startOAuthMock } = vi.hoisted(() => ({
  connectionMock: vi.fn(),
  startOAuthMock: vi.fn(),
}))

vi.mock('@/presentation/provider/RepositoriesProvider', () => ({
  useRepository: () => ({
    emailCvRepository: {
      connection: connectionMock,
      startOAuth: startOAuthMock,
    },
  }),
}))

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

describe('GmailSyncBar role permissions', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('hides banner for HR when Gmail is connected without errors', async () => {
    connectionMock.mockResolvedValue({
      connected: true,
      configured: true,
      requires_reconnect: false,
      mailbox: 'tuyendung@gmail.com',
    })

    const { container } = render(<GmailSyncBar canReconnect={false} />)
    await waitFor(() => {
      expect(connectionMock).toHaveBeenCalledTimes(1)
    })

    expect(container.firstChild).toBeNull()
  })

  it('shows disconnect warning without any action button for HR when reconnect is required', async () => {
    connectionMock.mockResolvedValue({
      connected: false,
      configured: true,
      requires_reconnect: true,
      mailbox: 'tuyendung@gmail.com',
    })

    render(<GmailSyncBar canReconnect={false} />)

    expect(
      await screen.findByText('Cần kết nối lại Gmail tuyển dụng'),
    ).toBeTruthy()
    expect(
      screen.getByText(/Vui lòng thông báo HR Manager để kết nối lại/),
    ).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/Quét mail mới/i)).toBeNull()
  })

  it('shows connected mailbox and reconnect button without manual scan button for HR Manager', async () => {
    connectionMock.mockResolvedValue({
      connected: true,
      configured: true,
      requires_reconnect: false,
      mailbox: 'tuyendung@gmail.com',
    })

    render(<GmailSyncBar canReconnect />)

    expect(await screen.findByText('tuyendung@gmail.com')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Kết nối lại Gmail' })).toBeTruthy()
    expect(screen.queryByText(/Quét mail mới/i)).toBeNull()
  })

  it('allows HR Manager to trigger OAuth reconnect when Gmail requires reconnect', async () => {
    connectionMock.mockResolvedValue({
      connected: false,
      configured: true,
      requires_reconnect: true,
      mailbox: 'tuyendung@gmail.com',
    })
    startOAuthMock.mockResolvedValue({})

    render(<GmailSyncBar canReconnect />)

    const reconnectButton = await screen.findByRole('button', {
      name: 'Kết nối lại Gmail',
    })
    fireEvent.click(reconnectButton)

    await waitFor(() => {
      expect(startOAuthMock).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(/Quét mail mới/i)).toBeNull()
  })
})
