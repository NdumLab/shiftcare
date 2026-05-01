import client from './client'

export interface Shift {
  id: number
  program_id: number | null
  location_id: number | null
  starts_at: string
  ends_at: string
  timezone: string
  required_worker_type: string | null
  worker_type?: string | null  // alias for compatibility
  status: 'draft' | 'open' | 'filled' | 'cancelled' | 'expired'
  approved_worker_id: number | null
  person_served_id: number | null
  organization_id: number
  created_at: string
  program_name?: string | null
  location_name?: string | null
  eligible_worker_count?: number
  request_count?: number
}

export interface ShiftRequirement {
  id: number
  shift_id: number
  certification_id: number
  certification_name?: string
}

export interface ShiftDetail extends Shift {
  requirements: ShiftRequirement[]
}

export interface CreateShiftPayload {
  program_id?: number
  location_id: number
  starts_at: string
  ends_at: string
  timezone: string
  required_worker_type?: string
  required_certification_id?: number
}

export interface ShiftRequest {
  id: number
  shift_id: number
  worker_id: number
  worker_name: string
  status: 'requested' | 'approved' | 'withdrawn' | 'not_selected' | 'cancelled'
  requested_at: string
  approved_at: string | null
  approved_by: number | null
}

// Supervisor: all shifts
export const getAllShifts = (params?: { status?: string }) =>
  client.get<Shift[]>('/api/shifts', { params }).then((r) => r.data)

// Worker: open eligible shifts
export const getOpenShifts = () =>
  client.get<Shift[]>('/api/shifts/open').then((r) => r.data)

export const getShift = (id: number) =>
  client.get<ShiftDetail>(`/api/shifts/${id}`).then((r) => r.data)

export const createShift = (payload: CreateShiftPayload) =>
  client.post<Shift>('/api/shifts', payload).then((r) => r.data)

export const updateShift = (id: number, payload: Partial<CreateShiftPayload>) =>
  client.patch<Shift>(`/api/shifts/${id}`, payload).then((r) => r.data)

export const publishShift = (id: number) =>
  client.post<Shift>(`/api/shifts/${id}/publish`).then((r) => r.data)

export const cancelShift = (id: number) =>
  client.post<Shift>(`/api/shifts/${id}/cancel`).then((r) => r.data)

export const expirePastShifts = () =>
  client.post('/api/shifts/expire-past').then((r) => r.data)

// Shift requests
export const requestShift = (shiftId: number) =>
  client.post(`/api/shifts/${shiftId}/request`).then((r) => r.data)

export const withdrawRequest = (shiftId: number) =>
  client.post(`/api/shifts/${shiftId}/withdraw-request`).then((r) => r.data)

export const getShiftRequests = (shiftId: number) =>
  client.get<ShiftRequest[]>(`/api/shifts/${shiftId}/requests`).then((r) => r.data)

export const approveRequest = (shiftId: number, workerId: number) =>
  client.post(`/api/shifts/${shiftId}/approve-request`, { worker_id: workerId }).then((r) => r.data)

export const unapproveRequest = (shiftId: number) =>
  client.post<Shift>(`/api/shifts/${shiftId}/unapprove`).then((r) => r.data)

// Worker: my requests across all shifts
export const getMyRequests = () =>
  client.get<ShiftRequest[]>('/api/shifts/my-requests').then((r) => r.data)
