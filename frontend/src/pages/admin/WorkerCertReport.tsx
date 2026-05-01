import { useQuery } from '@tanstack/react-query'
import { getWorkerCertReport } from '../../api/reports'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'

export default function WorkerCertReport() {
  const { data: report, isLoading } = useQuery({
    queryKey: ['worker-cert-report'],
    queryFn: getWorkerCertReport,
  })

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Worker Certification Report</h1>
      <p className="text-sm text-slate-500 mb-6">Current certification status for all active workers.</p>

      {!report?.length ? (
        <EmptyState title="No data yet" />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Worker</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Total Certs</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Valid</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Expired</th>
              </tr>
            </thead>
            <tbody>
              {report.map((row) => (
                <tr key={row.worker_id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">{row.worker_name}</td>
                  <td className="px-4 py-3 text-sm text-slate-700 text-right">{row.total_certs}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`text-sm font-medium ${row.valid_certs > 0 ? 'text-green-600' : 'text-slate-400'}`}>
                      {row.valid_certs}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={`text-sm font-medium ${row.expired_certs > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                      {row.expired_certs}
                    </span>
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
