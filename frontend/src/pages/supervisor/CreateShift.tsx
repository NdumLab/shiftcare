import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createShift, publishShift } from '../../api/shifts'
import { getPrograms } from '../../api/programs'
import { getLocations } from '../../api/locations'
import { getCertifications } from '../../api/certifications'
import Spinner from '../../components/Spinner'
import toast from 'react-hot-toast'

const WORKER_TYPES = ['DSP', 'RN', 'LPN', 'CNA', 'other']
const TIMEZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles']

export default function CreateShift() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: programs, isLoading: programsLoading } = useQuery({ queryKey: ['programs'], queryFn: getPrograms })
  const { data: locations, isLoading: locationsLoading } = useQuery({ queryKey: ['locations'], queryFn: getLocations })
  const { data: certs } = useQuery({ queryKey: ['certifications'], queryFn: getCertifications })

  const [form, setForm] = useState({
    program_id: '',
    location_id: '',
    starts_at: '',
    ends_at: '',
    timezone: 'America/New_York',
    required_worker_type: '',
    required_certification_id: '',
    publish: false,
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        location_id: Number(form.location_id),
        ...(form.program_id ? { program_id: Number(form.program_id) } : {}),
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: new Date(form.ends_at).toISOString(),
        timezone: form.timezone,
        ...(form.required_worker_type ? { required_worker_type: form.required_worker_type } : {}),
        ...(form.required_certification_id ? { required_certification_id: Number(form.required_certification_id) } : {}),
      }
      const shift = await createShift(payload)
      if (form.publish) {
        await publishShift(shift.id)
      }
      return shift
    },
    onSuccess: (shift) => {
      toast.success(form.publish ? 'Shift posted and published!' : 'Shift created as draft')
      queryClient.invalidateQueries({ queryKey: ['all-shifts'] })
      navigate(`/supervisor/shifts/${shift.id}`)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to create shift'
      toast.error(msg)
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.location_id) return toast.error('Location is required')
    if (!form.starts_at || !form.ends_at) return toast.error('Start and end time are required')
    createMutation.mutate()
  }

  if (programsLoading || locationsLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Post a Shift</h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        {/* Program */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Program</label>
          <select
            value={form.program_id}
            onChange={(e) => setForm({ ...form, program_id: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">— No program —</option>
            {programs?.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        {/* Location */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Location <span className="text-red-500">*</span></label>
          <select
            required
            value={form.location_id}
            onChange={(e) => setForm({ ...form, location_id: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Select location…</option>
            {locations?.map((l) => (
              <option key={l.id} value={l.id}>{l.name} {l.region ? `(${l.region})` : ''}</option>
            ))}
          </select>
        </div>

        {/* Start / End */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Start <span className="text-red-500">*</span></label>
            <input
              type="datetime-local"
              required
              value={form.starts_at}
              onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">End <span className="text-red-500">*</span></label>
            <input
              type="datetime-local"
              required
              value={form.ends_at}
              onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Timezone */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Timezone</label>
          <select
            value={form.timezone}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>{tz}</option>
            ))}
          </select>
        </div>

        {/* Worker type */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Worker Type</label>
          <select
            value={form.required_worker_type}
            onChange={(e) => setForm({ ...form, required_worker_type: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">— Any —</option>
            {WORKER_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* Required cert */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Required Certification</label>
          <select
            value={form.required_certification_id}
            onChange={(e) => setForm({ ...form, required_certification_id: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">— None —</option>
            {certs?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Publish toggle */}
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={form.publish}
            onChange={(e) => setForm({ ...form, publish: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-sm text-slate-700">Publish immediately (notify eligible workers)</span>
        </label>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/supervisor/shifts')}
            className="flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 py-2.5 rounded-lg text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
          >
            {createMutation.isPending ? 'Saving…' : form.publish ? 'Post & Publish' : 'Save Draft'}
          </button>
        </div>
      </form>
    </div>
  )
}
