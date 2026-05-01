import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAllShifts } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import { shiftStatusVariant } from '../../utils/badgeVariants'
import { formatShiftTime } from '../../utils/date'
import { Link } from 'react-router-dom'
import { PlusIcon } from '@heroicons/react/24/outline'

const STATUS_OPTIONS = ['', 'draft', 'open', 'filled', 'cancelled', 'expired']

export default function AllShifts() {
  const [statusFilter, setStatusFilter] = useState('')

  const { data: shifts, isLoading } = useQuery({
    queryKey: ['all-shifts', statusFilter],
    queryFn: () => getAllShifts(statusFilter ? { status: statusFilter } : undefined),
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Shifts</h1>
          <p className="text-sm text-slate-500 mt-0.5">{shifts?.length ?? 0} shifts</p>
        </div>
        <Link
          to="/supervisor/shifts/new"
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <PlusIcon className="h-4 w-4" />
          Post Shift
        </Link>
      </div>

      {/* Filter */}
      <div className="mb-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All statuses'}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : !shifts?.length ? (
        <EmptyState title="No shifts found" message="Try adjusting the filter or post a new shift." />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">ID</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Time</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Location</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Eligible</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((shift) => (
                <tr key={shift.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm text-slate-500">#{shift.id}</td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {formatShiftTime(shift.starts_at, shift.ends_at, shift.timezone)}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {shift.location_name ?? `#${shift.location_id}`}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600 capitalize">{shift.worker_type ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={shiftStatusVariant(shift.status)}>{shift.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    {(shift as { eligible_worker_count?: number }).eligible_worker_count ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/supervisor/shifts/${shift.id}`}
                      className="text-xs text-indigo-600 hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
