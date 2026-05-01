import axios from 'axios'
import toast from 'react-hot-toast'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
  withCredentials: true,
})

client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      toast.error('Request timed out — please try again.')
    } else if (error.response?.status === 401) {
      sessionStorage.removeItem('token')
      const requestUrl = error.config?.url ?? ''
      const isSessionCheck = requestUrl === '/api/me' || requestUrl.endsWith('/api/me')
      const isLoginPage = window.location.pathname === '/login'
      if (!isSessionCheck && !isLoginPage) {
        window.location.assign('/login')
      }
    } else if (error.response?.status === 429) {
      toast.error('Too many requests — please slow down.')
    } else if (error.response?.status >= 500) {
      toast.error('Server error — please try again shortly.')
    }
    return Promise.reject(error)
  },
)

export default client
