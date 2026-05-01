import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getShift, getShiftRequests, publishShift, cancelShift, approveRequest, unapproveRequest } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import Badge from '../../components/Badge'
import { shiftStatusVariant, requestStatusVariant } from '../../utils/badgeVariants'
import { formatShiftTime, formatDateTime } from '../../utils/date'
import { ClockIcon, MapPinIcon, AcademicCapIcon, UsersIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'

export default function SupervisorShiftDetail() {
  const { id } = useParams<{ id: string }>()
  const shiftId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: shift, isLoading } = useQuery({
    queryKey: ['shift', shiftId],
    queryFn: () => getShift(shiftId),
    enabled: !!shiftId,
  })

  const { data: requests } = useQuery({
    queryKey: ['shift-requests', shiftId],
    queryFn: () => getShiftRequests(shiftId),
    enabled: !!shiftId && shift?.status === 'open',
  })

  const publishMutation = useMutation({
    mutationFn: () => publishShift(shiftId),
    onSuccess: () => {
      toast.success('Shift published — eligible workers notified')
      queryClient.invalidateQueries({ queryKey: ['shift', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['all-shifts'] })
    },
    onError: () => toast.error('Failed to publish'),
  })

  const cancelMutation = useMutation({
    mutationFn: () => cancelShift(shiftId),
    onSuccess: () => {
      toast.success('Shift cancelled')
      queryClient.invalidateQueries({ queryKey: ['shift', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['all-shifts'] })
    },
    onError: () => toast.error('Failed to cancel'),
  })

  const approveMutation = useMutation({
    mutationFn: (workerId: number) => approveRequest(shiftId, workerId),
    onSuccess: () => {
      toast.success('Worker approved! Shift is now filled.')
      queryClient.invalidateQueries({ queryKey: ['shift', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['shift-requests', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['all-shifts'] })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to approve'
      toast.error(msg)
    },
  })

  const unapproveMutation = useMutation({
    mutationFn: () => unapproveRequest(shiftId),
    onSuccess: () => {
      toast.success('Approval revoked — shift is open again.')
      queryClient.invalidateQueries({ queryKey: ['shift', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['shift-requests', shiftId] })
      queryClient.invalidateQueries({ queryKey: ['all-shifts'] })
    },
    onError: () => toast.error('Failed to revoke approval'),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!shift) return <p className="text-slate-500">Shift not found.</p>

  return (
    <div className="max-w-2xl">
      <button onClick={() => navigate('/supervisor/shifts')} className="text-sm text-slate-500 hover:text-slate-700 mb-4 inline-flex items-center gap-1">
        ← Back
      </button>

      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold text-slate-900 flex-1">
          Shift #{shift.id}
        </h1>
        <Badge variant={shiftStatusVariant(shift.status)}>{shift.status}</Badge>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 mb-6">
        <Detail icon={ClockIcon} label="Time">
          {formatShiftTime(shift.starts_at, shift.ends_at, shift.timezone)}
        </Detail>
        <Detail icon={MapPinIcon} label="Location">
          {shift.location_name ?? `#${shift.location_id}`}
        </Detail>
        {shift.required_worker_type && (
          <Detail icon={AcademicCapIcon} label="Worker Type">
            <span className="capitalize">{shift.required_worker_type}</span>
          </Detail>
        )}
        <Detail icon={UsersIcon} label="Eligible Workers">
          {shift.eligible_worker_count ?? 0}
        </Detail>
        <div className="text-xs text-slate-400">Created {formatDateTime(shift.created_at)}</div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 mb-8">
        {shift.status === 'draft' && (
          <button
            onClick={() => publishMutation.mutate()}
            disabled={publishMutation.isPending}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg text-sm"
          >
            {publishMutation.isPending ? 'Publishing…' : 'Publish Shift'}
          </button>
        )}
        {shift.status === 'filled' && (
          <button
            onClick={() => {
              if (confirm('Revoke approval and reopen this shift?')) unapproveMutation.mutate()
            }}
            disabled={unapproveMutation.isPending}
            className="flex-1 border border-amber-300 text-amber-700 hover:bg-amber-50 disabled:opacity-60 py-2.5 rounded-lg text-sm font-medium"
          >
            {unapproveMutation.isPending ? 'Revoking…' : 'Unapprove / Reopen'}
          </button>
        )}
        {(shift.status === 'draft' || shift.status === 'open') && (
          <button
            onClick={() => {
              if (confirm('Cancel this shift?')) cancelMutation.mutate()
            }}
            disabled={cancelMutation.isPending}
            className="flex-1 border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-60 py-2.5 rounded-lg text-sm font-medium"
          >
            {cancelMutation.isPending ? 'Cancelling…' : 'Cancel Shift'}
          </button>
        )}
      </div>

      {/* Requests */}
      {shift.status === 'open' && (
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Requests ({requests?.length ?? 0})
          </h2>
          {!requests?.length ? (
            <p className="text-sm text-slate-500">No requests yet.</p>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Worker</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Requested</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((req) => (
                    <tr key={req.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">{req.worker_name}</td>
                      <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(req.requested_at)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={requestStatusVariant(req.status)}>{req.status.replace('_', ' ')}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {req.status === 'requested' && (
                          <button
                            onClick={() => approveMutation.mutate(req.worker_id)}
                            disabled={approveMutation.isPending}
                            className="text-xs bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white px-3 py-1 rounded-lg transition-colors"
                          >
                            Approve
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
