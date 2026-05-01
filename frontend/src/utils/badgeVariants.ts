export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info'

export function shiftStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'open':      return 'info'
    case 'filled':    return 'success'
    case 'draft':     return 'default'
    case 'cancelled': return 'danger'
    case 'expired':   return 'warning'
    default:          return 'default'
  }
}

export function requestStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'approved':     return 'success'
    case 'requested':    return 'info'
    case 'withdrawn':    return 'default'
    case 'not_selected': return 'warning'
    default:             return 'default'
  }
}
