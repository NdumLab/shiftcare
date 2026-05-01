import client from './client'

export interface LoginPayload {
  email: string
  password: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
}

export interface CurrentUser {
  id: number
  email: string
  name: string
  role: 'admin' | 'supervisor' | 'worker'
  organization_id: number
  status: string
}

export const login = (payload: LoginPayload) =>
  client.post<LoginResponse>('/api/auth/login', payload).then((r) => r.data)

export const me = () =>
  client.get<CurrentUser>('/api/me').then((r) => r.data)

export const forgotPassword = (email: string) =>
  client.post('/api/auth/forgot-password', { email }).then((r) => r.data)

export const resetPassword = (token: string, new_password: string) =>
  client.post('/api/auth/reset-password', { token, new_password }).then((r) => r.data)

export const logout = () =>
  client.post('/api/auth/logout').then((r) => r.data)
