import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getCertifications, createCertification, updateCertification, deactivateCertification } from '../../api/certifications'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import { PlusIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { Certification } from '../../api/certifications'

interface CertFormProps {
  name: string
  description: string
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
}

function CertForm({ name, description, onNameChange, onDescriptionChange }: CertFormProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
        <input value={name} onChange={(e) => onNameChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
        <textarea value={description} onChange={(e) => onDescriptionChange(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
        />
      </div>
    </div>
  )
}

export default function Certifications() {
  const queryClient = useQueryClient()
  const { data: certs, isLoading } = useQuery({ queryKey: ['certifications'], queryFn: getCertifications })

  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Certification | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const openCreate = () => { setName(''); setDescription(''); setShowCreate(true) }
  const openEdit = (c: Certification) => { setEditing(c); setName(c.name); setDescription(c.description ?? '') }

  const createMutation = useMutation({
    mutationFn: () => createCertification(name, description || undefined),
    onSuccess: () => {
      toast.success('Certification created')
      queryClient.invalidateQueries({ queryKey: ['certifications'] })
      setShowCreate(false)
    },
    onError: () => toast.error('Failed to create'),
  })

  const updateMutation = useMutation({
    mutationFn: () => updateCertification(editing!.id, { name, description: description || undefined }),
    onSuccess: () => {
      toast.success('Certification updated')
      queryClient.invalidateQueries({ queryKey: ['certifications'] })
      setEditing(null)
    },
    onError: () => toast.error('Failed to update'),
  })

  const deactivateMutation = useMutation({
    mutationFn: deactivateCertification,
    onSuccess: () => {
      toast.success('Certification deactivated')
      queryClient.invalidateQueries({ queryKey: ['certifications'] })
    },
    onError: () => toast.error('Failed to deactivate'),
  })

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Certifications</h1>
          <p className="text-sm text-slate-500 mt-0.5">{certs?.length ?? 0} certifications</p>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          <PlusIcon className="h-4 w-4" />
          Add Certification
        </button>
      </div>

      {!certs?.length ? (
        <EmptyState title="No certifications yet" />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Description</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {certs.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">{c.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{c.description ?? '—'}</td>
                  <td className="px-4 py-3 flex gap-3">
                    <button onClick={() => openEdit(c)} className="text-xs text-indigo-600 hover:underline">Edit</button>
                    <button onClick={() => { if (confirm(`Deactivate ${c.name}?`)) deactivateMutation.mutate(c.id) }}
                      className="text-xs text-red-500 hover:underline"
                    >Deactivate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add Certification" size="sm">
        <div className="space-y-4">
          <CertForm
            name={name}
            description={description}
            onNameChange={setName}
            onDescriptionChange={setDescription}
          />
          <div className="flex gap-3">
            <button onClick={() => setShowCreate(false)}
              className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 py-2 rounded-lg text-sm"
            >Cancel</button>
            <button onClick={() => createMutation.mutate()} disabled={!name || createMutation.isPending}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium"
            >{createMutation.isPending ? 'Creating…' : 'Create'}</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Certification" size="sm">
        <div className="space-y-4">
          <CertForm
            name={name}
            description={description}
            onNameChange={setName}
            onDescriptionChange={setDescription}
          />
          <div className="flex gap-3">
            <button onClick={() => setEditing(null)}
              className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 py-2 rounded-lg text-sm"
            >Cancel</button>
            <button onClick={() => updateMutation.mutate()} disabled={!name || updateMutation.isPending}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium"
            >{updateMutation.isPending ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
