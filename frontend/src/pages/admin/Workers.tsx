import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getWorkers, createWorker, deactivateWorker, assignCert, removeCert } from '../../api/workers'
import { getCertifications } from '../../api/certifications'
import { getLocations } from '../../api/locations'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { Worker } from '../../api/workers'

const WORKER_TYPES = ['DSP', 'RN', 'LPN', 'CNA', 'other']

function uniqueRegions(values: Array<string | null | undefined>) {
  return Array.from(new Set(
    values
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value))
  )).sort((a, b) => a.localeCompare(b))
}

function AssignCertModal({ worker, onClose }: { worker: Worker; onClose: () => void }) {
  const queryClient = useQueryClient()
  const { data: allCerts } = useQuery({ queryKey: ['certifications'], queryFn: getCertifications })
  const [certId, setCertId] = useState('')
  const [expiresAt, setExpiresAt] = useState('')

  const assignMutation = useMutation({
    mutationFn: () => assignCert(worker.id, Number(certId), expiresAt || undefined),
    onSuccess: () => {
      toast.success('Certification assigned')
      queryClient.invalidateQueries({ queryKey: ['workers'] })
      onClose()
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to assign cert'
      toast.error(msg)
    },
  })

  const removeMutation = useMutation({
    mutationFn: (wCertId: number) => removeCert(worker.id, wCertId),
    onSuccess: () => {
      toast.success('Certification removed')
      queryClient.invalidateQueries({ queryKey: ['workers'] })
    },
    onError: () => toast.error('Failed to remove cert'),
  })

  const availableCerts = allCerts?.filter(
    (c) => !worker.certifications.some((wc) => wc.certification_id === c.id)
  ) ?? []

  return (
    <div className="space-y-4">
      {/* Current certs */}
      {worker.certifications.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Current Certifications</p>
          <div className="space-y-1">
            {worker.certifications.map((wc) => (
              <div key={wc.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-slate-800">{wc.certification_name}</p>
                  {wc.expires_at && (
                    <p className="text-xs text-slate-400">Expires {String(wc.expires_at).slice(0, 10)}</p>
                  )}
                </div>
                <button
                  onClick={() => removeMutation.mutate(wc.id)}
                  disabled={removeMutation.isPending}
                  className="text-slate-400 hover:text-red-500 transition-colors"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assign new */}
      {availableCerts.length > 0 ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase">Assign Certification</p>
          <select
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Select certification…</option>
            {availableCerts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div>
            <label className="text-xs text-slate-600 block mb-1">Expires date (optional)</label>
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            onClick={() => assignMutation.mutate()}
            disabled={!certId || assignMutation.isPending}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium"
          >
            {assignMutation.isPending ? 'Assigning…' : 'Assign Cert'}
          </button>
        </div>
      ) : (
        <p className="text-sm text-slate-500">All certifications assigned.</p>
      )}
    </div>
  )
}

export default function Workers() {
  const queryClient = useQueryClient()
  const { data: workers, isLoading } = useQuery({ queryKey: ['workers'], queryFn: getWorkers })
  const { data: locations } = useQuery({ queryKey: ['locations'], queryFn: getLocations })

  const [showCreate, setShowCreate] = useState(false)
  const [certWorker, setCertWorker] = useState<Worker | null>(null)

  // Create form state
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', region: '', worker_type: '' })

  const createMutation = useMutation({
    mutationFn: () => createWorker({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      ...(form.region.trim() ? { region: form.region.trim() } : {}),
      ...(form.worker_type ? { worker_type: form.worker_type } : {}),
    }),
    onSuccess: () => {
      toast.success('Worker created')
      queryClient.invalidateQueries({ queryKey: ['workers'] })
      setShowCreate(false)
      setForm({ name: '', email: '', password: '', phone: '', region: '', worker_type: '' })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to create worker'
      toast.error(msg)
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: deactivateWorker,
    onSuccess: () => {
      toast.success('Worker deactivated')
      queryClient.invalidateQueries({ queryKey: ['workers'] })
    },
    onError: () => toast.error('Failed to deactivate'),
  })

  if (isLoading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>
  }

  const regionOptions = uniqueRegions([
    ...(workers?.map((worker) => worker.region) ?? []),
    ...(locations?.map((location) => location.region) ?? []),
  ])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Workers</h1>
          <p className="text-sm text-slate-500 mt-0.5">{workers?.length ?? 0} workers</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          <PlusIcon className="h-4 w-4" />
          Add Worker
        </button>
      </div>

      {!workers?.length ? (
        <EmptyState title="No workers yet" />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Email</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Region</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Certs</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {workers.map((w) => (
                <tr key={w.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">{w.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{w.email}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{w.region ?? '—'}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{w.worker_type ?? '—'}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{w.certifications.length}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      w.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {w.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => setCertWorker(w)}
                        className="text-xs text-indigo-600 hover:underline"
                      >
                        Certs
                      </button>
                      {w.active !== false && (
                        <button
                          onClick={() => { if (confirm(`Deactivate ${w.name}?`)) deactivateMutation.mutate(w.id) }}
                          className="text-xs text-red-500 hover:underline"
                        >
                          Deactivate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create worker modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add Worker">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name <span className="text-red-500">*</span></label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Jane Smith"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email <span className="text-red-500">*</span></label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="jane@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password <span className="text-red-500">*</span></label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="555-1234"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Region</label>
              <input
                list="worker-region-options"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Enter a region"
              />
              <datalist id="worker-region-options">
                {regionOptions.map((region) => <option key={region} value={region} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Worker Type</label>
              <select value={form.worker_type} onChange={(e) => setForm({ ...form, worker_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">— None —</option>
                {WORKER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowCreate(false)}
              className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 py-2 rounded-lg text-sm"
            >Cancel</button>
            <button
              onClick={() => createMutation.mutate()}
              disabled={!form.name || !form.email || !form.password || createMutation.isPending}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium"
            >
              {createMutation.isPending ? 'Creating…' : 'Create Worker'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Cert management modal */}
      {certWorker && (
        <Modal open={!!certWorker} onClose={() => setCertWorker(null)} title={`Certifications — ${certWorker.name}`}>
          <AssignCertModal worker={certWorker} onClose={() => setCertWorker(null)} />
        </Modal>
      )}
    </div>
  )
}
