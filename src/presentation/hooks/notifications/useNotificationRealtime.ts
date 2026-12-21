import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { type NotificationWsMessage } from '@/domain/models/Notification'
import { env } from '@/env'
import { getStoredAccessToken } from '@/shared/auth-storage'
import { Endpoints } from '@/shared/endpoints'
import { toast } from 'sonner'

export const NOTIFICATIONS_QUERY_KEY = 'notifications'
export const NOTIFICATIONS_UNREAD_QUERY_KEY = 'notifications-unread-count'

const EVENT_TYPE_FALLBACK_TITLES: Record<string, string> = {
  JD_SUBMITTED: 'Có JD mới cần xử lý',
  JD_COMPLETED: 'JD đã được hoàn thiện',
  JD_APPROVED: 'JD đã được phê duyệt',
  JD_REJECTED: 'JD bị từ chối',
  JD_REQUESTED_CHANGES: 'JD cần chỉnh sửa',
  SESSION_ASSIGNED: 'Bạn được phân công phiên tuyển dụng mới',
  CV_RECEIVED: 'Có CV mới cần kiểm tra',
  CV_EXTRACTION_REVIEW_REQUIRED: 'Có CV cần kiểm tra nội dung OCR',
  CV_EXTRACTION_FAILED: 'Trích xuất nội dung CV thất bại',
  AVAILABILITY_CREATED: 'Lịch rảnh phỏng vấn đã được cập nhật',
  AVAILABILITY_UPDATED: 'Lịch rảnh phỏng vấn đã được cập nhật',
  AVAILABILITY_DELETED: 'Lịch rảnh phỏng vấn đã thay đổi',
}

export function buildNotificationWsUrl(apiBaseUrl?: string): string {
  const base = (apiBaseUrl || '').trim()
  if (base) {
    try {
      const parsed = new URL(base)
      const protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
      const origin = `${protocol}//${parsed.host}`
      return `${origin}${Endpoints.Notifications.WS_PATH}`
    } catch {
      // fallback to window.location below
    }
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${protocol}//${window.location.host}${Endpoints.Notifications.WS_PATH}`
  }
  return `ws://localhost:8000${Endpoints.Notifications.WS_PATH}`
}

export function useNotificationRealtime(enabled: boolean) {
  const { notificationRepository } = useRepository()
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)
  const retryCountRef = useRef(0)
  const seenIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      setConnected(false)
      return
    }

    let disposed = false
    let socket: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    const invalidateNotifications = () => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_UNREAD_QUERY_KEY],
      })
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_QUERY_KEY],
      })
    }

    const connect = () => {
      if (disposed) return
      const token = getStoredAccessToken()
      if (!token) {
        setConnected(false)
        return
      }

      try {
        const wsUrl = buildNotificationWsUrl(env.VITE_APP_API_URL)
        socket = new WebSocket(wsUrl)
      } catch {
        setConnected(false)
        return
      }

      socket.onopen = () => {
        if (disposed || !socket) return
        const latestToken = getStoredAccessToken()
        if (!latestToken) {
          socket.close()
          return
        }
        socket.send(
          JSON.stringify({
            type: 'auth',
            access_token: latestToken,
          }),
        )
      }

      socket.onmessage = async (event) => {
        if (disposed) return
        let payload: NotificationWsMessage | null = null
        try {
          payload = JSON.parse(event.data)
        } catch {
          return
        }
        if (!payload || typeof payload !== 'object') return

        if (payload.type === 'notification.connected') {
          retryCountRef.current = 0
          setConnected(true)
          invalidateNotifications()
          return
        }

        if (payload.type === 'notification.read') {
          invalidateNotifications()
          return
        }

        if (payload.type === 'notification.created') {
          invalidateNotifications()

          const eventType = payload.data?.event_type || ''
          if (eventType.startsWith('JD_')) {
            void queryClient.invalidateQueries({ queryKey: ['hm-jds'] })
            void queryClient.invalidateQueries({ queryKey: ['hrm-jds'] })
          }

          const notifId = payload.data?.id
          if (notifId && seenIdsRef.current.has(notifId)) return
          if (notifId) {
            seenIdsRef.current.add(notifId)
            if (seenIdsRef.current.size > 100) {
              const first = seenIdsRef.current.values().next().value
              if (first) seenIdsRef.current.delete(first)
            }
          }

          try {
            const page = await notificationRepository.list({
              page: 1,
              page_size: 5,
            })
            const matched =
              (notifId && page.items.find((it) => it.id === notifId)) ||
              page.items[0]
            if (matched) {
              toast.info(matched.title, {
                description: matched.message,
              })
              return
            }
          } catch {
            // fallback to event_type label
          }

          const fallbackTitle =
            EVENT_TYPE_FALLBACK_TITLES[eventType] || 'Bạn có thông báo mới'
          toast.info(fallbackTitle)
        }
      }

      socket.onerror = () => {
        // onclose will handle reconnect
      }

      socket.onclose = (ev) => {
        setConnected(false)
        if (disposed) return
        // Do not retry on forbidden origin
        if (ev.code === 4403) return

        const hasToken = Boolean(getStoredAccessToken())
        if (!hasToken) return

        // On auth rejection (4401), cap retries so we don't spin when token is invalid
        if (ev.code === 4401 && retryCountRef.current >= 3) return

        const attempt = retryCountRef.current
        retryCountRef.current += 1
        const delayMs = Math.min(30000, 1000 * Math.pow(2, Math.min(attempt, 5)))
        reconnectTimer = setTimeout(connect, delayMs)
      }
    }

    connect()

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        invalidateNotifications()
        if (!socket || socket.readyState === WebSocket.CLOSED) {
          retryCountRef.current = 0
          connect()
        }
      }
    }

    window.addEventListener('online', handleVisibilityOrOnline)
    document.addEventListener('visibilitychange', handleVisibilityOrOnline)

    return () => {
      disposed = true
      setConnected(false)
      if (reconnectTimer) clearTimeout(reconnectTimer)
      window.removeEventListener('online', handleVisibilityOrOnline)
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline)
      if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING)
      ) {
        socket.close()
      }
    }
  }, [enabled, notificationRepository, queryClient])

  return { connected }
}
