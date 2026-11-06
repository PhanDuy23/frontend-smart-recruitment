import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { handleSessionExpired, isSessionExpiringActive } from '@/shared/helpers'
import { toast } from 'sonner'
import { QueryClient } from '@tanstack/react-query'
import * as authStorage from '@/shared/auth-storage'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

describe('Session expired handler', () => {
  let queryClient: QueryClient
  const originalLocation = window.location

  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    queryClient = new QueryClient()
    vi.spyOn(queryClient, 'clear')
    vi.spyOn(authStorage, 'clearAuthStorage')

    delete (window as any).location
    ;(window as any).location = {
      ...originalLocation,
      pathname: '/dashboard',
      assign: vi.fn(),
      href: 'http://localhost:3000/dashboard',
    }
  })

  afterEach(() => {
    vi.useRealTimers()
    ;(window as any).location = originalLocation
  })

  it('triggers toast and redirects to /auth/login after 2000ms', () => {
    handleSessionExpired(queryClient)

    expect(authStorage.clearAuthStorage).toHaveBeenCalled()
    expect(queryClient.clear).toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith(
      'Phiên đã hết hạn, vui lòng đăng nhập lại.',
      expect.objectContaining({ id: 'session-expired-toast' }),
    )
    expect(isSessionExpiringActive()).toBe(true)

    // Not yet redirected at 1900ms
    vi.advanceTimersByTime(1900)
    expect(window.location.assign).not.toHaveBeenCalled()

    // Redirected at 2000ms
    vi.advanceTimersByTime(100)
    expect(window.location.assign).toHaveBeenCalledWith('/auth/login')
    expect(isSessionExpiringActive()).toBe(false)
  })

  it('prevents duplicate notifications and timers when called multiple times during timeout', () => {
    handleSessionExpired(queryClient)
    handleSessionExpired(queryClient)
    handleSessionExpired(queryClient)

    expect(toast.error).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(2000)
    expect(window.location.assign).toHaveBeenCalledTimes(1)
  })
})
