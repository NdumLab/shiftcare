import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './context/AuthContext'

// Layout & guards
import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import Spinner from './components/Spinner'

// Pages
import Login from './pages/Login'

// Worker pages
import WorkerDashboard from './pages/worker/Dashboard'
import OpenShifts from './pages/worker/OpenShifts'
import WorkerShiftDetail from './pages/worker/ShiftDetail'
import MyRequests from './pages/worker/MyRequests'
import MyApprovedShifts from './pages/worker/MyApprovedShifts'
import Notifications from './pages/worker/Notifications'

// Supervisor pages
import SupervisorDashboard from './pages/supervisor/Dashboard'
import AllShifts from './pages/supervisor/AllShifts'
import CreateShift from './pages/supervisor/CreateShift'
import SupervisorShiftDetail from './pages/supervisor/ShiftDetail'
import SupervisorNotifications from './pages/supervisor/Notifications'

// Admin pages
import AdminDashboard from './pages/admin/Dashboard'
import AdminShifts from './pages/admin/Shifts'
import AdminShiftDetail from './pages/admin/ShiftDetail'
import AdminNotifications from './pages/admin/Notifications'
import Workers from './pages/admin/Workers'
import Programs from './pages/admin/Programs'
import Locations from './pages/admin/Locations'
import Certifications from './pages/admin/Certifications'
import WorkerCertReport from './pages/admin/WorkerCertReport'
import AuditLog from './pages/admin/AuditLog'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
})

const roleHome: Record<string, string> = {
  admin: '/admin',
  supervisor: '/supervisor',
  worker: '/worker',
}

// Root redirect: unauthenticated → /login, authenticated → role home
function RootRedirect() {
  const { user, isLoading } = useAuth()
  if (isLoading) return <div className="flex items-center justify-center h-screen"><Spinner size="lg" /></div>
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={roleHome[user.role] ?? '/login'} replace />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
          <Routes>
            {/* Public */}
            <Route path="/login" element={<Login />} />

            {/* Root redirect */}
            <Route path="/" element={<RootRedirect />} />

            {/* Worker routes */}
            <Route element={<ProtectedRoute allowedRole="worker" />}>
              <Route element={<AppLayout />}>
                <Route path="/worker" element={<WorkerDashboard />} />
                <Route path="/worker/shifts" element={<OpenShifts />} />
                <Route path="/worker/shifts/:id" element={<WorkerShiftDetail />} />
                <Route path="/worker/my-requests" element={<MyRequests />} />
                <Route path="/worker/approved" element={<MyApprovedShifts />} />
                <Route path="/worker/notifications" element={<Notifications />} />
              </Route>
            </Route>

            {/* Supervisor routes */}
            <Route element={<ProtectedRoute allowedRole="supervisor" />}>
              <Route element={<AppLayout />}>
                <Route path="/supervisor" element={<SupervisorDashboard />} />
                <Route path="/supervisor/shifts" element={<AllShifts />} />
                <Route path="/supervisor/shifts/new" element={<CreateShift />} />
                <Route path="/supervisor/shifts/:id" element={<SupervisorShiftDetail />} />
                <Route path="/supervisor/notifications" element={<SupervisorNotifications />} />
              </Route>
            </Route>

            {/* Admin routes */}
            <Route element={<ProtectedRoute allowedRole="admin" />}>
              <Route element={<AppLayout />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/shifts" element={<AdminShifts />} />
                <Route path="/admin/shifts/:id" element={<AdminShiftDetail />} />
                <Route path="/admin/workers" element={<Workers />} />
                <Route path="/admin/programs" element={<Programs />} />
                <Route path="/admin/locations" element={<Locations />} />
                <Route path="/admin/certifications" element={<Certifications />} />
                <Route path="/admin/reports/workers" element={<WorkerCertReport />} />
                <Route path="/admin/reports/audit" element={<AuditLog />} />
                <Route path="/admin/notifications" element={<AdminNotifications />} />
              </Route>
            </Route>

            {/* 404 */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
