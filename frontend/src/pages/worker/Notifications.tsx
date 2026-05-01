import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getNotifications, markRead, markAllRead } from '../../api/notifications'
import { useAuth } from '../../context/AuthContext'
import Spinner from '../../components/Spinner'
import EmptyState from '../../components/EmptyState'
import { formatDateTime } from '../../utils/date'
import { BellIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'

function shiftUrl(role: string, shiftId: number): string {
  if (role === 'admin') return `/admin/shifts/${shiftId}`
  if (role === 'supervisor') return `/supervisor/shifts/${shiftId}`
  return `/worker/shifts/${shiftId}`
}

export default function Notifications() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
  })

  const markOneMutation = useMutation({
    mutationFn: markRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['badge'] })
    },
  })

  const markAllMutation = useMutation({
    mutationFn: markAllRead,
    onSuccess: () => {
      toast.success('All notifications marked as read')
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['badge'] })
    },
  })

  function handleClick(notifId: number, shiftId: number | null, isRead: boolean) {
    if (!isRead) markOneMutation.mutate(notifId)
    if (shiftId && user) navigate(shiftUrl(user.role, shiftId))
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  const unread = notifications?.filter((n) => !n.read_at).length ?? 0

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          {unread > 0 && (
            <p className="text-sm text-slate-500 mt-0.5">{unread} unread</p>
          )}
        </div>
        {unread > 0 && (
          <button
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
            className="text-sm text-indigo-600 hover:underline disabled:opacity-60"
          >
            Mark all read
          </button>
        )}
      </div>

      {!notifications?.length ? (
        <EmptyState title="No notifications" message="You're all caught up!" />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const clickable = !!n.related_shift_id
            return (
              <div
                key={n.id}
                onClick={() => handleClick(n.id, n.related_shift_id ?? null, !!n.read_at)}
                className={`bg-white rounded-xl border p-4 flex gap-4 transition-colors ${
                  n.read_at ? 'border-slate-200' : 'border-indigo-200 bg-indigo-50/30'
                } ${clickable ? 'cursor-pointer hover:bg-slate-50' : ''}`}
              >
                <div className={`h-9 w-9 flex-shrink-0 rounded-full flex items-center justify-center ${
                  n.read_at ? 'bg-slate-100' : 'bg-indigo-100'
                }`}>
                  <BellIcon className={`h-5 w-5 ${n.read_at ? 'text-slate-400' : 'text-indigo-600'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${n.read_at ? 'text-slate-700' : 'text-slate-900 font-medium'}`}>
                    {n.message}
                  </p>
                  {clickable && (
                    <p className="text-xs text-indigo-500 mt-0.5">Click to view shift →</p>
                  )}
                  <p className="text-xs text-slate-400 mt-0.5">{formatDateTime(n.created_at)}</p>
                </div>
                {!n.read_at && (
                  <button
                    onClick={(e) => { e.stopPropagation(); markOneMutation.mutate(n.id) }}
                    disabled={markOneMutation.isPending}
                    className="flex-shrink-0 text-xs text-slate-400 hover:text-indigo-600 transition-colors"
                  >
                    Mark read
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
