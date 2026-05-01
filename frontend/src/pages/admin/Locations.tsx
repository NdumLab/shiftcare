import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getLocations, createLocation, updateLocation, deactivateLocation } from '../../api/locations'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import { PlusIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { Location } from '../../api/locations'

interface LocationFormState {
  name: string
  address: string
  region: string
}

interface LocationFormProps {
  form: LocationFormState
  onChange: (form: LocationFormState) => void
}

function LocationForm({ form, onChange }: LocationFormProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
        <input value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
        <input value={form.address} onChange={(e) => onChange({ ...form, address: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Region</label>
        <input value={form.region} onChange={(e) => onChange({ ...form, region: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. east, west"
        />
      </div>
    </div>
  )
}

export default function Locations() {
  const queryClient = useQueryClient()
  const { data: locations, isLoading } = useQuery({ queryKey: ['locations'], queryFn: getLocations })

  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Location | null>(null)
  const [form, setForm] = useState({ name: '', address: '', region: '' })

  const openCreate = () => { setForm({ name: '', address: '', region: '' }); setShowCreate(true) }
  const openEdit = (l: Location) => { setEditing(l); setForm({ name: l.name, address: l.address ?? '', region: l.region ?? '' }) }

  const createMutation = useMutation({
    mutationFn: () => createLocation({
      name: form.name,
      ...(form.address ? { address: form.address } : {}),
      ...(form.region ? { region: form.region } : {}),
    }),
    onSuccess: () => {
      toast.success('Location created')
      queryClient.invalidateQueries({ queryKey: ['locations'] })
      setShowCreate(false)
    },
    onError: () => toast.error('Failed to create location'),
  })

  const updateMutation = useMutation({
    mutationFn: () => updateLocation(editing!.id, {
      name: form.name,
      ...(form.address ? { address: form.address } : {}),
      ...(form.region ? { region: form.region } : {}),
    }),
    onSuccess: () => {
      toast.success('Location updated')
      queryClient.invalidateQueries({ queryKey: ['locations'] })
      setEditing(null)
    },
    onError: () => toast.error('Failed to update location'),
  })

  const deactivateMutation = useMutation({
    mutationFn: deactivateLocation,
    onSuccess: () => {
      toast.success('Location deactivated')
      queryClient.invalidateQueries({ queryKey: ['locations'] })
    },
    onError: () => toast.error('Failed to deactivate'),
  })

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Locations</h1>
          <p className="text-sm text-slate-500 mt-0.5">{locations?.length ?? 0} locations</p>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          <PlusIcon className="h-4 w-4" />
          Add Location
        </button>
      </div>

      {!locations?.length ? (
        <EmptyState title="No locations yet" />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Address</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Region</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {locations.map((l) => (
                <tr key={l.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">{l.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{l.address ?? '—'}</td>
                  <td className="px-4 py-3 text-sm text-slate-500 capitalize">{l.region ?? '—'}</td>
                  <td className="px-4 py-3 flex gap-3">
                    <button onClick={() => openEdit(l)} className="text-xs text-indigo-600 hover:underline">Edit</button>
                    <button onClick={() => { if (confirm(`Deactivate ${l.name}?`)) deactivateMutation.mutate(l.id) }}
                      className="text-xs text-red-500 hover:underline"
                    >Deactivate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add Location" size="sm">
        <div className="space-y-4">
          <LocationForm form={form} onChange={setForm} />
          <div className="flex gap-3">
            <button onClick={() => setShowCreate(false)}
              className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 py-2 rounded-lg text-sm"
            >Cancel</button>
            <button onClick={() => createMutation.mutate()} disabled={!form.name || createMutation.isPending}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium"
            >{createMutation.isPending ? 'Creating…' : 'Create'}</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Location" size="sm">
        <div className="space-y-4">
          <LocationForm form={form} onChange={setForm} />
          <div className="flex gap-3">
            <button onClick={() => setEditing(null)}
              className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 py-2 rounded-lg text-sm"
            >Cancel</button>
            <button onClick={() => updateMutation.mutate()} disabled={!form.name || updateMutation.isPending}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium"
            >{updateMutation.isPending ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
