import { type NotificationRepository } from '@/application/repositories/NotificationRepository'
import {
  type ListNotificationsParams,
  type NotificationItem,
  type NotificationPage,
} from '@/domain/models/Notification'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const NotificationRepositoryImpl = (): NotificationRepository => {
  const client = HttpClient.getAxiosInstance()

  return {
    async list(
      params: ListNotificationsParams = {},
      signal?: AbortSignal,
    ): Promise<NotificationPage> {
      const res = await client.get<Envelope<NotificationPage>>(
        Endpoints.Notifications.ROOT,
        {
          params: {
            page: params.page ?? 1,
            page_size: params.page_size ?? 20,
            ...(params.is_read !== undefined
              ? { is_read: params.is_read }
              : {}),
            ...(params.event_type ? { event_type: params.event_type } : {}),
          },
          signal,
        },
      )
      return (
        res.data?.data || {
          items: [],
          total: 0,
          page: 1,
          page_size: 20,
          generated_at: new Date().toISOString(),
        }
      )
    },

    async unreadCount(signal?: AbortSignal): Promise<number> {
      const res = await client.get<Envelope<{ count: number }>>(
        Endpoints.Notifications.UNREAD_COUNT,
        { signal },
      )
      return res.data?.data?.count ?? 0
    },

    async markAsRead(id: string): Promise<NotificationItem> {
      const res = await client.patch<Envelope<NotificationItem>>(
        Endpoints.Notifications.MARK_READ(id),
      )
      return res.data?.data
    },

    async markAllAsRead(beforeIso: string): Promise<number> {
      const res = await client.post<Envelope<{ updated_count: number }>>(
        Endpoints.Notifications.READ_ALL,
        { before: beforeIso },
      )
      return res.data?.data?.updated_count ?? 0
    },
  }
}

export const notificationRepository = NotificationRepositoryImpl()
