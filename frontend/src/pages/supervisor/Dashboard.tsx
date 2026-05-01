import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { usePreventBack } from '../../hooks/usePreventBack'
import { getSupervisorReport } from '../../api/reports'
import { expirePastShifts } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import { Link } from 'react-router-dom'
import { CalendarIcon, CheckCircleIcon, ExclamationCircleIcon, ClockIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'

export default function SupervisorDashboard() {
  usePreventBack()
  const queryClient = useQueryClient()
  const { data: report, isLoading } = useQuery({
    queryKey: ['supervisor-report'],
    queryFn: getSupervisorReport,
  })

  const expireMutation = useMutation({
    mutationFn: expirePastShifts,
    onSuccess: (data: { expired_count?: number }) => {
      toast.success(`${data?.expired_count ?? 0} shifts expired`)
      queryClient.invalidateQueries({ queryKey: ['supervisor-report'] })
      queryClient.invalidateQueries({ queryKey: ['all-shifts'] })
    },
    onError: () => toast.error('Failed to expire shifts'),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  const stats = [
    { label: 'Open Shifts', value: report?.open_shifts ?? 0, icon: CalendarIcon, color: 'bg-indigo-50 text-indigo-600' },
    { label: 'Filled This Week', value: report?.filled_this_week ?? 0, icon: CheckCircleIcon, color: 'bg-green-50 text-green-600' },
    { label: 'Unfilled This Week', value: report?.unfilled_this_week ?? 0, icon: ExclamationCircleIcon, color: 'bg-red-50 text-red-600' },
    {
      label: 'Avg Hours to Fill',
      value: report?.avg_hours_to_fill != null ? `${report.avg_hours_to_fill.toFixed(1)}h` : '—',
      icon: ClockIcon,
      color: 'bg-slate-50 text-slate-600',
    },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Supervisor Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Weekly overview</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => expireMutation.mutate()}
            disabled={expireMutation.isPending}
            className="text-sm border border-slate-300 text-slate-600 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-colors"
          >
            Expire Past Shifts
          </button>
          <Link
            to="/supervisor/shifts/new"
            className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg transition-colors font-medium"
          >
            Post Shift
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-2">
            <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${stat.color}`}>
              <stat.icon className="h-5 w-5" />
            </div>
            <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            <p className="text-xs text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Shifts by location */}
      {report?.shifts_by_location && report.shifts_by_location.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Shifts by Location (This Week)</h2>
          <table className="min-w-full">
            <thead>
              <tr>
                <th className="text-left text-xs font-medium text-slate-500 pb-2">Location</th>
                <th className="text-right text-xs font-medium text-slate-500 pb-2">Shifts</th>
              </tr>
            </thead>
            <tbody>
              {report.shifts_by_location.map((row) => (
                <tr key={row.location_name ?? row.location_id} className="border-t border-slate-100">
                  <td className="py-2 text-sm text-slate-700">{row.location_name ?? '—'}</td>
                  <td className="py-2 text-sm text-slate-900 font-medium text-right">{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
