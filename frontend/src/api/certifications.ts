import client from './client'

export interface Certification {
  id: number
  name: string
  description: string | null
  organization_id: number
  is_active: boolean
}

export const getCertifications = () =>
  client.get<Certification[]>('/api/certifications').then((r) => r.data)

export const createCertification = (name: string, description?: string) =>
  client.post<Certification>('/api/certifications', { name, description }).then((r) => r.data)

export const updateCertification = (id: number, payload: { name?: string; description?: string }) =>
  client.patch<Certification>(`/api/certifications/${id}`, payload).then((r) => r.data)

export const deactivateCertification = (id: number) =>
  client.post(`/api/certifications/${id}/deactivate`).then((r) => r.data)
