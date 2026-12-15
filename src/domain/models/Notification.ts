export interface NotificationItem {
  id: string
  actor_id: string | null
  event_type: string
  title: string
  message: string
  resource_type: 'jd' | 'recruitment_session' | 'cv' | string
  resource_id: string
  metadata: Record<string, any>
  created_at: string
  read_at: string | null
}

export interface NotificationPage {
  items: NotificationItem[]
  total: number
  page: number
  page_size: number
  generated_at: string
}

export interface ListNotificationsParams {
  page?: number
  page_size?: number
  is_read?: boolean
  event_type?: string
}

export type NotificationWsMessage =
  | { type: 'notification.connected'; data: Record<string, never> }
  | {
      type: 'notification.created'
      data: { id: string; event_type: string }
    }
  | { type: 'notification.read'; data: { id?: string } }
  | { type: 'ping'; data: Record<string, never> }
