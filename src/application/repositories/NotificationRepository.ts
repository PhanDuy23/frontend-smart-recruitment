import {
  type ListNotificationsParams,
  type NotificationItem,
  type NotificationPage,
} from '@/domain/models/Notification'

export interface NotificationRepository {
  list(
    params?: ListNotificationsParams,
    signal?: AbortSignal,
  ): Promise<NotificationPage>
  unreadCount(signal?: AbortSignal): Promise<number>
  markAsRead(id: string): Promise<NotificationItem>
  markAllAsRead(beforeIso: string): Promise<number>
}
