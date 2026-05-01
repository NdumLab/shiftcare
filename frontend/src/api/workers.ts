import client from './client'

export interface WorkerCert {
  id: number
  certification_id: number
  certification_name: string
  expires_at: string | null
}

export interface Worker {
  id: number
  user_id: number
  name: string
  email: string
  phone: string | null
  region: string | null
  worker_type: string | null
  active: boolean
  max_weekly_hours: number | null
  organization_id: number
  certifications: WorkerCert[]
  // convenience aliases used in UI
  full_name?: string
  is_active?: boolean
}

export interface CreateWorkerPayload {
  name: string
  email: string
  password: string
  phone?: string
  region?: string
  worker_type?: string
}

export interface UpdateWorkerPayload {
  name?: string
  phone?: string
  region?: string
  worker_type?: string
}

export const getWorkers = () =>
  client.get<Worker[]>('/api/workers').then((r) => r.data)

export const getWorker = (id: number) =>
  client.get<Worker>(`/api/workers/${id}`).then((r) => r.data)

export const createWorker = (payload: CreateWorkerPayload) =>
  client.post<Worker>('/api/workers', payload).then((r) => r.data)

export const updateWorker = (id: number, payload: UpdateWorkerPayload) =>
  client.patch<Worker>(`/api/workers/${id}`, payload).then((r) => r.data)

export const deactivateWorker = (id: number) =>
  client.post(`/api/workers/${id}/deactivate`).then((r) => r.data)

export const assignCert = (workerId: number, certificationId: number, expiresAt?: string) =>
  client.post(`/api/workers/${workerId}/certifications`, {
    certification_id: certificationId,
    ...(expiresAt ? { expires_at: expiresAt } : {}),
  }).then((r) => r.data)

export const removeCert = (workerId: number, certId: number) =>
  client.post(`/api/workers/${workerId}/certifications/${certId}/remove`).then((r) => r.data)
