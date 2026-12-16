import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, it, expect, vi } from 'vitest'
import { ExportJdPdfButton } from '@/presentation/features/job-descriptions'
import type { HmJd } from '@/domain/models/HmJd'
const mocks = vi.hoisted(() => ({
  role: 'hr_manager',
  download: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('sonner', () => ({
  toast: {
    error: mocks.toastError,
    success: vi.fn(),
  },
}))
vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({ user: { role: { name: mocks.role } } }),
}))
vi.mock('@/infrastructure/services/jdPdfApi', () => ({
  downloadJdPdf: mocks.download,
}))
const jd = {
  id: 'jd-1',
  role: 'Lập trình viên Python',
  status: 'COMPLETED',
} as HmJd
beforeEach(() => {
  vi.resetAllMocks()
  mocks.role = 'hr_manager'
  mocks.download.mockResolvedValue(
    new Blob(['%PDF-test'], { type: 'application/pdf' }),
  )
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:jd-test'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  })
})
function mount(item = jd) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExportJdPdfButton jd={item} />
    </QueryClientProvider>,
  )
}
it('downloads completed JD using the manager endpoint', async () => {
  let filename = ''
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      filename = this.download
    })
  mount()
  fireEvent.click(screen.getByRole('button', { name: '↓ Xuất PDF' }))
  await waitFor(() =>
    expect(mocks.download).toHaveBeenCalledWith('jd-1', 'hr_manager'),
  )
  await waitFor(() => expect(click).toHaveBeenCalled())
  expect(filename).toBe('JD-Lập trình viên Python.pdf')
})
it('allows HM export and reports errors for retry', async () => {
  mocks.role = 'hiring_manager'
  mocks.download.mockRejectedValue({ error: { message: 'PDF failed' } })
  mount()
  fireEvent.click(screen.getByRole('button', { name: '↓ Xuất PDF' }))
  await waitFor(() =>
    expect(mocks.toastError).toHaveBeenCalledWith('PDF failed'),
  )
  expect(mocks.download).toHaveBeenCalledWith('jd-1', 'hiring_manager')
})
it('hides export until completed and from unsupported roles', () => {
  mount({ ...jd, status: 'PENDING_COMPLETION' })
  expect(screen.queryByRole('button')).toBeNull()
})
