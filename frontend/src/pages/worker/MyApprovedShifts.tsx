import { useQuery } from '@tanstack/react-query'
import { getMyRequests, getShift } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import { formatShiftTime } from '../../utils/date'
import { ClockIcon, MapPinIcon } from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'

export default function MyApprovedShifts() {
  const { data: requests, isLoading } = useQuery({
    queryKey: ['my-requests'],
    queryFn: getMyRequests,
  })

  const approved = requests?.filter((r) => r.status === 'approved') ?? []

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Approved Shifts</h1>
      <p className="text-sm text-slate-500 mb-6">Shifts you have been approved for.</p>

      {!approved.length ? (
        <EmptyState title="No approved shifts" message="Your approved shifts will appear here." />
      ) : (
        <div className="space-y-3">
          {approved.map((req) => (
            <ApprovedShiftCard key={req.id} shiftId={req.shift_id} />
          ))}
        </div>
      )}
    </div>
  )
}

function ApprovedShiftCard({ shiftId }: { shiftId: number }) {
  const { data: shift, isLoading } = useQuery({
    queryKey: ['shift', shiftId],
    queryFn: () => getShift(shiftId),
  })

  if (isLoading) return <div className="h-20 bg-slate-100 animate-pulse rounded-xl" />
  if (!shift) return null

  return (
    <Link
      to={`/worker/shifts/${shift.id}`}
      className="block bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-slate-900">{shift.program_name ?? `Program #${shift.program_id}`}</p>
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
          Approved
        </span>
      </div>
      <div className="mt-2 space-y-1 text-sm text-slate-600">
        <div className="flex items-center gap-2">
          <ClockIcon className="h-4 w-4 text-slate-400" />
          {formatShiftTime(shift.starts_at, shift.ends_at, shift.timezone)}
        </div>
        <div className="flex items-center gap-2">
          <MapPinIcon className="h-4 w-4 text-slate-400" />
          {shift.location_name ?? `Location #${shift.location_id}`}
        </div>
      </div>
    </Link>
  )
}
