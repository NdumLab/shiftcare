import { useQuery } from '@tanstack/react-query'
import { usePreventBack } from '../../hooks/usePreventBack'
import { getOpenShifts } from '../../api/shifts'
import { getBadge } from '../../api/notifications'
import { useAuth } from '../../context/AuthContext'
import Spinner from '../../components/Spinner'
import { Link } from 'react-router-dom'
import { CalendarIcon, ClipboardDocumentListIcon, BellIcon } from '@heroicons/react/24/outline'

export default function WorkerDashboard() {
  usePreventBack()
  const { user } = useAuth()
  const { data: openShifts, isLoading: shiftsLoading } = useQuery({
    queryKey: ['open-shifts'],
    queryFn: getOpenShifts,
  })
  const { data: badge } = useQuery({
    queryKey: ['badge'],
    queryFn: getBadge,
    refetchInterval: 60_000,
  })

  const stats = [
    {
      label: 'Eligible Open Shifts',
      value: shiftsLoading ? '—' : openShifts?.length ?? 0,
      icon: CalendarIcon,
      to: '/worker/shifts',
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'My Requests',
      value: '—',
      icon: ClipboardDocumentListIcon,
      to: '/worker/my-requests',
      color: 'bg-slate-50 text-slate-600',
    },
    {
      label: 'Unread Notifications',
      value: badge?.unread_count ?? 0,
      icon: BellIcon,
      to: '/worker/notifications',
      color: 'bg-red-50 text-red-600',
    },
  ]

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Welcome back, {user?.name?.split(' ')[0]}</h1>
      <p className="text-sm text-slate-500 mb-6">Here's what's happening today.</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4 hover:shadow-md transition-shadow"
          >
            <div className={`h-11 w-11 rounded-lg flex items-center justify-center ${stat.color}`}>
              <stat.icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">
                {shiftsLoading && stat.label === 'Eligible Open Shifts' ? (
                  <Spinner size="sm" />
                ) : (
                  stat.value
                )}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{stat.label}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Quick actions */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Quick Links</h2>
        <div className="space-y-2">
          <Link to="/worker/shifts" className="block text-sm text-indigo-600 hover:underline">
            Browse open shifts →
          </Link>
          <Link to="/worker/my-requests" className="block text-sm text-indigo-600 hover:underline">
            View my requests →
          </Link>
          <Link to="/worker/approved" className="block text-sm text-indigo-600 hover:underline">
            See approved shifts →
          </Link>
        </div>
      </div>
    </div>
  )
}
