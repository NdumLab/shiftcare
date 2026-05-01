import client from './client'

export interface Notification {
  id: number
  organization_id: number
  user_id: number
  notification_type: string
  title: string
  message: string
  related_shift_id: number | null
  read_at: string | null
  created_at: string
}

export interface BadgeResponse {
  unread_count: number
}

export const getNotifications = () =>
  client.get<Notification[]>('/api/notifications').then((r) => r.data)

export const getBadge = () =>
  client.get<BadgeResponse>('/api/notifications/badge').then((r) => r.data)

export const markRead = (id: number) =>
  client.post(`/api/notifications/${id}/read`).then((r) => r.data)

export const markAllRead = () =>
  client.post('/api/notifications/read-all').then((r) => r.data)
