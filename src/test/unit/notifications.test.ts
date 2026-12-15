import { describe, expect, it } from 'vitest'
import { buildNotificationWsUrl } from '@/presentation/hooks/notifications/useNotificationRealtime'

describe('buildNotificationWsUrl', () => {
  it('converts http API URL to ws notifications endpoint', () => {
    expect(buildNotificationWsUrl('http://localhost:8000')).toBe(
      'ws://localhost:8000/api/v1/notifications/ws',
    )
  })

  it('converts https API URL to wss notifications endpoint', () => {
    expect(buildNotificationWsUrl('https://api.example.com/')).toBe(
      'wss://api.example.com/api/v1/notifications/ws',
    )
  })
})
