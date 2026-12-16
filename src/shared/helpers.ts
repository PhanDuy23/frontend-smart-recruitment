import type { QueryClient } from '@tanstack/react-query'
import { clearAuthStorage } from './auth-storage'
import { toast } from 'sonner'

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

const NULLISH_TEXT_VALUES = new Set(['null', 'none', 'undefined', 'n/a'])

/**
 * Chuẩn hóa chuỗi văn bản có thể là null/rỗng hoặc giá trị giả rỗng từ LLM/backend
 * (vd: "null", "None", "N/A"). Trả về `null` nếu không có giá trị thực tế.
 */
export function normalizeNullableText(value?: string | null): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (NULLISH_TEXT_VALUES.has(trimmed.toLowerCase())) return null
  return trimmed
}
