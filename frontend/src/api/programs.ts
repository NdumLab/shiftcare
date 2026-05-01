import client from './client'

export interface Program {
  id: number
  name: string
  description: string | null
  organization_id: number
  is_active: boolean
}

export const getPrograms = () =>
  client.get<Program[]>('/api/programs').then((r) => r.data)

export const createProgram = (name: string, description?: string) =>
  client.post<Program>('/api/programs', { name, description }).then((r) => r.data)

export const updateProgram = (id: number, payload: { name?: string; description?: string }) =>
  client.patch<Program>(`/api/programs/${id}`, payload).then((r) => r.data)

export const deactivateProgram = (id: number) =>
  client.post(`/api/programs/${id}/deactivate`).then((r) => r.data)
