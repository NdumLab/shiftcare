import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getMyRequests, getOpenShifts, requestShift, type Shift } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import { shiftStatusVariant } from '../../utils/badgeVariants'
import { formatShiftTime } from '../../utils/date'
import { MapPinIcon, ClockIcon, AcademicCapIcon } from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'

function ShiftCard({ shift }: { shift: Shift }) {
  const queryClient = useQueryClient()
  const requestMutation = useMutation({
    mutationFn: () => requestShift(shift.id),
    onSuccess: () => {
      toast.success('Shift requested!')
      queryClient.setQueryData<Shift[]>(['open-shifts'], (old) =>
        old?.filter((item) => item.id !== shift.id) ?? old
      )
      queryClient.invalidateQueries({ queryKey: ['open-shifts'] })
      queryClient.invalidateQueries({ queryKey: ['my-requests'] })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Could not request shift'
      if (msg === 'You have already requested this shift') {
        queryClient.setQueryData<Shift[]>(['open-shifts'], (old) =>
          old?.filter((item) => item.id !== shift.id) ?? old
        )
        queryClient.invalidateQueries({ queryKey: ['my-requests'] })
      }
      toast.error(msg)
    },
  })

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/worker/shifts/${shift.id}`} className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors">
          {shift.program_name ?? `Program #${shift.program_id}`}
        </Link>
        <Badge variant={shiftStatusVariant(shift.status)}>{shift.status}</Badge>
      </div>

      <div className="space-y-1.5 text-sm text-slate-600">
        <div className="flex items-center gap-2">
          <ClockIcon className="h-4 w-4 text-slate-400 flex-shrink-0" />
          <span>{formatShiftTime(shift.starts_at, shift.ends_at, shift.timezone)}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPinIcon className="h-4 w-4 text-slate-400 flex-shrink-0" />
          <span>{shift.location_name ?? `Location #${shift.location_id}`}</span>
        </div>
        {shift.worker_type && (
          <div className="flex items-center gap-2">
            <AcademicCapIcon className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <span className="capitalize">{shift.worker_type}</span>
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-1">
        <Link
          to={`/worker/shifts/${shift.id}`}
          className="flex-1 text-center text-sm border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg py-1.5 transition-colors"
        >
          Details
        </Link>
        <button
          onClick={() => requestMutation.mutate()}
          disabled={requestMutation.isPending}
          className="flex-1 text-sm bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg py-1.5 transition-colors font-medium"
        >
          {requestMutation.isPending ? 'Requesting…' : 'Request'}
        </button>
      </div>
    </div>
  )
}

export default function OpenShifts() {
  const { data: shifts, isLoading } = useQuery({
    queryKey: ['open-shifts'],
    queryFn: getOpenShifts,
  })
  const { data: requests, isLoading: requestsLoading } = useQuery({
    queryKey: ['my-requests'],
    queryFn: getMyRequests,
  })

  if (isLoading || requestsLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  const activeRequestedShiftIds = new Set(
    requests
      ?.filter((req) => req.status === 'requested' || req.status === 'approved')
      .map((req) => req.shift_id) ?? []
  )
  const visibleShifts = shifts?.filter((shift) => !activeRequestedShiftIds.has(shift.id)) ?? []

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Open Shifts</h1>
      <p className="text-sm text-slate-500 mb-6">Shifts you are eligible for.</p>

      {!visibleShifts.length ? (
        <EmptyState title="No open shifts" message="Check back later — you'll be notified when new shifts are posted." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleShifts.map((shift) => (
            <ShiftCard key={shift.id} shift={shift} />
          ))}
        </div>
      )}
    </div>
  )
}
