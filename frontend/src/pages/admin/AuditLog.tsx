import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAuditLog } from '../../api/reports'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import { formatDateTime } from '../../utils/date'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline'

const ACTION_OPTIONS = [
  '', 'shift_created', 'shift_published', 'shift_cancelled', 'shift_filled',
  'shift_request_created', 'shift_request_approved', 'worker_created',
  'worker_deactivated', 'cert_assigned', 'cert_removed',
]

export default function AuditLog() {
  const [page, setPage] = useState(1)
  const [action, setAction] = useState('')
  const PAGE_SIZE = 25

  const { data, isLoading } = useQuery({
    queryKey: ['audit-log', page, action],
    queryFn: () => getAuditLog({ page, page_size: PAGE_SIZE, ...(action ? { action } : {}) }),
  })

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Audit Log</h1>
      <p className="text-sm text-slate-500 mb-6">All system actions for your organization.</p>

      {/* Filters */}
      <div className="mb-4 flex gap-3">
        <select
          value={action}
          onChange={(e) => { setAction(e.target.value); setPage(1) }}
          className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {ACTION_OPTIONS.map((a) => (
            <option key={a} value={a}>{a || 'All actions'}</option>
          ))}
        </select>
        {data && (
          <span className="text-sm text-slate-500 self-center">{data.total} entries</span>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : !data?.items.length ? (
        <EmptyState title="No entries found" />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">When</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Actor</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Action</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Resource</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((entry) => (
                  <tr key={entry.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(entry.created_at)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">{entry.actor_name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                        {entry.action}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">
                      {entry.entity_type ?? '—'}
                      {entry.entity_id ? ` #${entry.entity_id}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                <ChevronLeftIcon className="h-4 w-4" />
                Previous
              </button>
              <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                Next
                <ChevronRightIcon className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
