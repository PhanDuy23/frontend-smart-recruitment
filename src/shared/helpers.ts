import type { QueryClient } from '@tanstack/react-query'
import { clearAuthStorage } from './auth-storage'
import { toast } from 'sonner'

export async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export const handleLogout = (queryClient?: QueryClient) => {
  // clear cache react query
  if (queryClient) {
    queryClient.clear()
  }
  clearAuthStorage()
}

let isSessionExpiring = false

export const isSessionExpiringActive = (): boolean => isSessionExpiring

export const handleSessionExpired = (
  queryClient?: QueryClient,
  redirectPath: string = '/auth/login',
) => {
  if (isSessionExpiring) return
  if (
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/auth/login')
  ) {
    return
  }

  isSessionExpiring = true

  // 1. Xóa cache và auth storage
  handleLogout(queryClient)

  // 2. Thông báo phiên đã hết hạn
  toast.error('Phiên đã hết hạn, vui lòng đăng nhập lại.', {
    id: 'session-expired-toast',
    duration: 3000,
  })

  // 3. Sau 2 giây sẽ redirect ra màn login
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      isSessionExpiring = false
      try {
        window.location.assign(redirectPath)
      } catch {
        window.location.href = redirectPath
      }
    }, 2000)
  }
}

export const convertListForInputSelect = (
  list: Array<Record<string, unknown>>,
  key: string,
  label: string,
) => {
  if (!list) return []

  return list.map((item) => ({
    ...item,
    label: item[label],
    value: item[key],
  }))
}
