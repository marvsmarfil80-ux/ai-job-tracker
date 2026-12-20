import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

type EmptyStateProps = {
  title: string
  hint: string
  action?: ReactNode
  bareIcon?: boolean
  iconClassName?: string
}

export default function EmptyState({ title, hint, action, bareIcon = false, iconClassName = '' }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      {bareIcon ? (
        <Inbox size={20} aria-hidden="true" className={iconClassName} />
      ) : (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sunken text-ink-muted">
          <Inbox size={20} aria-hidden="true" className={iconClassName} />
        </span>
      )}
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink-muted">{hint}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
