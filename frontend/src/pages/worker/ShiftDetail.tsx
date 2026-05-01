import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getShift, requestShift, withdrawRequest } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import Badge from '../../components/Badge'
import { shiftStatusVariant } from '../../utils/badgeVariants'
import { formatShiftTime, formatDateTime } from '../../utils/date'
import { ClockIcon, MapPinIcon, AcademicCapIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'

export default function WorkerShiftDetail() {
  const { id } = useParams<{ id: string }>()
  const shiftId = Number(id)
  const queryClient = useQueryClient()

  const { data: shift, isLoading } = useQuery({
    queryKey: ['shift', shiftId],
    queryFn: () => getShift(shiftId),
    enabled: !!shiftId,
  })

  const requestMutation = useMutation({
    mutationFn: () => requestShift(shiftId),
    onSuccess: () => {
      toast.success('Shift requested!')
      queryClient.invalidateQueries({ queryKey: ['shift', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['open-shifts'] })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Could not request shift'
      toast.error(msg)
    },
  })

  const withdrawMutation = useMutation({
    mutationFn: () => withdrawRequest(shiftId),
    onSuccess: () => {
      toast.success('Request withdrawn')
      queryClient.invalidateQueries({ queryKey: ['shift', shiftId] })
    },
    onError: () => toast.error('Could not withdraw'),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!shift) {
    return <p className="text-slate-500">Shift not found.</p>
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold text-slate-900 flex-1">
          {shift.program_name ?? `Program #${shift.program_id}`}
        </h1>
        <Badge variant={shiftStatusVariant(shift.status)}>{shift.status}</Badge>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <Detail icon={ClockIcon} label="Time">
          {formatShiftTime(shift.starts_at, shift.ends_at, shift.timezone)}
        </Detail>
        <Detail icon={MapPinIcon} label="Location">
          {shift.location_name ?? `Location #${shift.location_id}`}
        </Detail>
        {shift.worker_type && (
          <Detail icon={AcademicCapIcon} label="Worker Type">
            <span className="capitalize">{shift.worker_type}</span>
          </Detail>
        )}
        {shift.requirements && shift.requirements.length > 0 && (
          <Detail icon={AcademicCapIcon} label="Required Certifications">
            <ul className="space-y-1">
              {shift.requirements.map((req) => (
                <li key={req.id} className="text-sm">
                  {req.certification_name ?? `Cert #${req.certification_id}`}
                </li>
              ))}
            </ul>
          </Detail>
        )}
        <div className="text-xs text-slate-400">
          Posted {formatDateTime(shift.created_at)}
        </div>
      </div>

      {shift.status === 'open' && (
        <div className="flex gap-3 mt-4">
          <button
            onClick={() => requestMutation.mutate()}
            disabled={requestMutation.isPending}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
          >
            {requestMutation.isPending ? 'Requesting…' : 'Request This Shift'}
          </button>
          <button
            onClick={() => withdrawMutation.mutate()}
            disabled={withdrawMutation.isPending}
            className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60 font-medium py-2.5 rounded-lg text-sm transition-colors"
          >
            {withdrawMutation.isPending ? 'Withdrawing…' : 'Withdraw Request'}
          </button>
        </div>
      )}
    </div>
  )
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex gap-3">
      <Icon className="h-5 w-5 text-slate-400 flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-0.5">{label}</p>
        <div className="text-sm text-slate-800">{children}</div>
      </div>
    </div>
  )
}
