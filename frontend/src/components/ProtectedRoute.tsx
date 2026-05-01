import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

type Role = 'admin' | 'supervisor' | 'worker'

const roleHome: Record<Role, string> = {
  admin: '/admin',
  supervisor: '/supervisor',
  worker: '/worker',
}

interface ProtectedRouteProps {
  allowedRole: Role
}

export default function ProtectedRoute({ allowedRole }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== allowedRole) {
    return <Navigate to={roleHome[user.role]} replace />
  }

  return <Outlet />
}
