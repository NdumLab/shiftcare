/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { me, login as apiLogin, logout as apiLogout, type CurrentUser, type LoginPayload } from '../api/auth'

interface AuthContextValue {
  user: CurrentUser | null
  isLoading: boolean
  login: (payload: LoginPayload) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    me()
      .then(setUser)
      .catch(() => sessionStorage.removeItem('token'))
      .finally(() => setIsLoading(false))
  }, [])

  const login = async (payload: LoginPayload) => {
    const { access_token } = await apiLogin(payload)
    sessionStorage.setItem('token', access_token)
    const currentUser = await me()
    setUser(currentUser)
  }

  const logout = async () => {
    await apiLogout().catch(() => undefined)
    sessionStorage.removeItem('token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
