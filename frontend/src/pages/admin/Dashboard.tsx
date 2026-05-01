import { useQuery } from '@tanstack/react-query'
import { usePreventBack } from '../../hooks/usePreventBack'
import { getWorkers } from '../../api/workers'
import { getPrograms } from '../../api/programs'
import { getLocations } from '../../api/locations'
import { getCertifications } from '../../api/certifications'
import Spinner from '../../components/Spinner'
import { Link } from 'react-router-dom'
import { UsersIcon, FolderIcon, MapPinIcon, AcademicCapIcon } from '@heroicons/react/24/outline'

export default function AdminDashboard() {
  usePreventBack()
  const { data: workers, isLoading: wLoading } = useQuery({ queryKey: ['workers'], queryFn: getWorkers })
  const { data: programs, isLoading: pLoading } = useQuery({ queryKey: ['programs'], queryFn: getPrograms })
  const { data: locations, isLoading: lLoading } = useQuery({ queryKey: ['locations'], queryFn: getLocations })
  const { data: certs, isLoading: cLoading } = useQuery({ queryKey: ['certifications'], queryFn: getCertifications })

  const isLoading = wLoading || pLoading || lLoading || cLoading

  const stats = [
    {
      label: 'Active Workers',
      value: workers?.filter((w) => w.active).length ?? '—',
      total: workers?.length ?? '—',
      icon: UsersIcon,
      to: '/admin/workers',
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Programs',
      value: programs?.length ?? '—',
      icon: FolderIcon,
      to: '/admin/programs',
      color: 'bg-slate-50 text-slate-600',
    },
    {
      label: 'Locations',
      value: locations?.length ?? '—',
      icon: MapPinIcon,
      to: '/admin/locations',
      color: 'bg-green-50 text-green-600',
    },
    {
      label: 'Certifications',
      value: certs?.length ?? '—',
      icon: AcademicCapIcon,
      to: '/admin/certifications',
      color: 'bg-yellow-50 text-yellow-600',
    },
  ]

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Admin Dashboard</h1>
      <p className="text-sm text-slate-500 mb-6">Manage your organization.</p>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((stat) => (
            <Link
              key={stat.label}
              to={stat.to}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-2 hover:shadow-md transition-shadow"
            >
              <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${stat.color}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
              <p className="text-xs text-slate-500">{stat.label}</p>
            </Link>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Reports</h2>
        <div className="space-y-2">
          <Link to="/admin/reports/workers" className="block text-sm text-indigo-600 hover:underline">
            Worker Certification Report →
          </Link>
          <Link to="/admin/reports/audit" className="block text-sm text-indigo-600 hover:underline">
            Audit Log →
          </Link>
        </div>
      </div>
    </div>
  )
}
