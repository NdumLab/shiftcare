import { useQuery } from '@tanstack/react-query'
import { getMyRequests, type ShiftRequest } from '../../api/shifts'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import { requestStatusVariant } from '../../utils/badgeVariants'
import { formatDateTime } from '../../utils/date'
import { Link } from 'react-router-dom'

function RequestRow({ req }: { req: ShiftRequest }) {
  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50">
      <td className="px-4 py-3">
        <Link to={`/worker/shifts/${req.shift_id}`} className="text-sm font-medium text-indigo-600 hover:underline">
          Shift #{req.shift_id}
        </Link>
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">{formatDateTime(req.requested_at)}</td>
      <td className="px-4 py-3">
        <Badge variant={requestStatusVariant(req.status)}>{req.status.replace('_', ' ')}</Badge>
      </td>
    </tr>
  )
}

export default function MyRequests() {
  const { data: requests, isLoading } = useQuery({
    queryKey: ['my-requests'],
    queryFn: getMyRequests,
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">My Requests</h1>
      <p className="text-sm text-slate-500 mb-6">All shifts you have requested.</p>

      {!requests?.length ? (
        <EmptyState title="No requests yet" message="Browse open shifts to request one." />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Shift</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Requested</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => (
                <RequestRow key={req.id} req={req} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
