import client from './client'

export interface ShiftsByLocationItem {
  location_id: number | null
  location_name: string | null
  total: number
  filled: number
  open: number
  cancelled: number
}

export interface SupervisorReport {
  open_shifts: number
  filled_this_week: number
  unfilled_this_week: number
  avg_hours_to_fill: number | null
  shifts_by_location: ShiftsByLocationItem[]
}

export interface WorkerCertReport {
  worker_id: number
  worker_name: string
  email: string
  active: boolean
  total_certs: number
  valid_certs: number
  expired_certs: number
}

export interface WorkerCertReportResponse {
  worker_cert_status: WorkerCertReport[]
}

export interface AuditEntry {
  id: number
  actor_user_id: number | null
  actor_name: string | null
  action: string
  entity_type: string | null
  entity_id: number | null
  log_metadata: Record<string, unknown> | null
  created_at: string
}

export interface AuditLogResponse {
  items: AuditEntry[]
  total: number
  page: number
  page_size: number
}

export const getSupervisorReport = () =>
  client.get<SupervisorReport>('/api/reports/supervisor').then((r) => r.data)

export const getWorkerCertReport = () =>
  client.get<WorkerCertReportResponse>('/api/reports/admin/workers').then((r) => r.data.worker_cert_status)

export const getAuditLog = (params?: {
  page?: number
  page_size?: number
  action?: string
  actor_id?: number
  date_from?: string
  date_to?: string
}) =>
  client.get<AuditLogResponse>('/api/reports/admin/audit', { params }).then((r) => r.data)
