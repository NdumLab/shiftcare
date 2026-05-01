import client from './client'

export interface Location {
  id: number
  name: string
  address: string | null
  region: string | null
  organization_id: number
  is_active: boolean
}

export const getLocations = () =>
  client.get<Location[]>('/api/locations').then((r) => r.data)

export const createLocation = (payload: { name: string; address?: string; region?: string }) =>
  client.post<Location>('/api/locations', payload).then((r) => r.data)

export const updateLocation = (id: number, payload: { name?: string; address?: string; region?: string }) =>
  client.patch<Location>(`/api/locations/${id}`, payload).then((r) => r.data)

export const deactivateLocation = (id: number) =>
  client.post(`/api/locations/${id}/deactivate`).then((r) => r.data)
