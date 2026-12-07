import type { ReactNode } from 'react'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}

export default function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
      <div className="min-w-0">
        <h1 className="wrap-break-word text-2xl text-ink">{title}</h1>
        {description && <p className="mt-1.5 wrap-break-word text-sm text-ink-muted">{description}</p>}
      </div>
      {actions}
    </header>
  )
}
