import { InboxIcon } from '@heroicons/react/24/outline'

interface EmptyStateProps {
  title?: string
  message?: string
}

export default function EmptyState({ title = 'Nothing here yet', message = '' }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
      <InboxIcon className="h-12 w-12 mb-3" />
      <p className="text-base font-medium text-slate-600">{title}</p>
      {message && <p className="text-sm mt-1">{message}</p>}
    </div>
  )
}
