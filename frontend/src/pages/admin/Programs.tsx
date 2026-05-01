import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPrograms, createProgram, updateProgram, deactivateProgram } from '../../api/programs'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import { PlusIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { Program } from '../../api/programs'

export default function Programs() {
  const queryClient = useQueryClient()
  const { data: programs, isLoading } = useQuery({ queryKey: ['programs'], queryFn: getPrograms })

  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Program | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const openCreate = () => { setName(''); setDescription(''); setShowCreate(true) }
  const openEdit = (p: Program) => { setEditing(p); setName(p.name); setDescription(p.description ?? '') }

  const createMutation = useMutation({
    mutationFn: () => createProgram(name, description || undefined),
    onSuccess: () => {
      toast.success('Program created')
      queryClient.invalidateQueries({ queryKey: ['programs'] })
      setShowCreate(false)
    },
    onError: () => toast.error('Failed to create program'),
  })

  const updateMutation = useMutation({
    mutationFn: () => updateProgram(editing!.id, { name, description: description || undefined }),
    onSuccess: () => {
      toast.success('Program updated')
      queryClient.invalidateQueries({ queryKey: ['programs'] })
      setEditing(null)
    },
    onError: () => toast.error('Failed to update program'),
  })

  const deactivateMutation = useMutation({
    mutationFn: deactivateProgram,
    onSuccess: () => {
      toast.success('Program deactivated')
      queryClient.invalidateQueries({ queryKey: ['programs'] })
    },
    onError: () => toast.error('Failed to deactivate'),
  })

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Programs</h1>
          <p className="text-sm text-slate-500 mt-0.5">{programs?.length ?? 0} programs</p>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          <PlusIcon className="h-4 w-4" />
          Add Program
        </button>
      </div>

      {!programs?.length ? (
        <EmptyState title="No programs yet" />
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
              {programs.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">{p.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{p.description ?? '—'}</td>
                  <td className="px-4 py-3 flex gap-3">
                    <button onClick={() => openEdit(p)} className="text-xs text-indigo-600 hover:underline">Edit</button>
                    <button onClick={() => { if (confirm(`Deactivate ${p.name}?`)) deactivateMutation.mutate(p.id) }}
                      className="text-xs text-red-500 hover:underline"
                    >Deactivate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add Program" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Program name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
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

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Program" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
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
