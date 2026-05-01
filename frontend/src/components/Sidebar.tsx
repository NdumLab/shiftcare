import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import {
  HomeIcon,
  CalendarIcon,
  ClipboardDocumentListIcon,
  BellIcon,
  UsersIcon,
  MapPinIcon,
  AcademicCapIcon,
  FolderIcon,
  ChartBarIcon,
  DocumentTextIcon,
  ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline'
import { useAuth } from '../context/AuthContext'
import { useQuery } from '@tanstack/react-query'
import { getBadge } from '../api/notifications'
import toast from 'react-hot-toast'

function NavItem({
  to,
  icon: Icon,
  label,
  badge,
  onClose,
}: {
  to: string
  icon: React.ElementType
  label: string
  badge?: number
  onClose?: () => void
}) {
  return (
    <NavLink
      to={to}
      onClick={onClose}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
          isActive
            ? 'bg-indigo-50 text-indigo-700'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`
      }
    >
      <Icon className="h-5 w-5 flex-shrink-0" />
      <span className="flex-1">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="inline-flex items-center justify-center h-5 min-w-5 px-1 rounded-full bg-red-500 text-white text-xs font-bold">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </NavLink>
  )
}

const workerNav = [
  { to: '/worker', icon: HomeIcon, label: 'Dashboard' },
  { to: '/worker/shifts', icon: CalendarIcon, label: 'Open Shifts' },
  { to: '/worker/my-requests', icon: ClipboardDocumentListIcon, label: 'My Requests' },
  { to: '/worker/approved', icon: ClipboardDocumentCheckIcon, label: 'Approved Shifts' },
  { to: '/worker/notifications', icon: BellIcon, label: 'Notifications', showBadge: true },
]

const supervisorNav = [
  { to: '/supervisor', icon: HomeIcon, label: 'Dashboard' },
  { to: '/supervisor/shifts', icon: CalendarIcon, label: 'All Shifts' },
  { to: '/supervisor/shifts/new', icon: CalendarIcon, label: 'Post Shift' },
  { to: '/supervisor/notifications', icon: BellIcon, label: 'Notifications', showBadge: true },
]

const adminNav = [
  { to: '/admin', icon: HomeIcon, label: 'Dashboard' },
  { to: '/admin/shifts', icon: CalendarIcon, label: 'Shifts' },
  { to: '/admin/workers', icon: UsersIcon, label: 'Workers' },
  { to: '/admin/programs', icon: FolderIcon, label: 'Programs' },
  { to: '/admin/locations', icon: MapPinIcon, label: 'Locations' },
  { to: '/admin/certifications', icon: AcademicCapIcon, label: 'Certifications' },
  { to: '/admin/reports/workers', icon: ChartBarIcon, label: 'Cert Report' },
  { to: '/admin/reports/audit', icon: DocumentTextIcon, label: 'Audit Log' },
  { to: '/admin/notifications', icon: BellIcon, label: 'Notifications', showBadge: true },
]

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const { user } = useAuth()
  const prevCount = useRef<number | null>(null)

  const { data: badge } = useQuery({
    queryKey: ['badge'],
    queryFn: getBadge,
    refetchInterval: 30_000,
    enabled: !!user,
  })

  useEffect(() => {
    if (!badge || user?.role === 'worker') return
    const count = badge.unread_count
    if (prevCount.current !== null && count > prevCount.current) {
      toast('New shift request — check Notifications', { icon: '🔔', duration: 5000 })
    }
    prevCount.current = count
  }, [badge, user?.role])

  const navItems =
    user?.role === 'admin'
      ? adminNav
      : user?.role === 'supervisor'
      ? supervisorNav
      : workerNav

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-5 border-b border-slate-200">
        <CalendarIcon className="h-6 w-6 text-indigo-600" />
        <span className="text-lg font-bold text-slate-900">ShiftCare</span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {navItems.map((item) => (
          <NavItem
            key={item.to}
            to={item.to}
            icon={item.icon}
            label={item.label}
            onClose={onClose}
            badge={'showBadge' in item && item.showBadge ? badge?.unread_count : undefined}
          />
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-slate-200">
        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-indigo-100 text-indigo-700 capitalize">
          {user?.role}
        </span>
      </div>
    </div>
  )
}
