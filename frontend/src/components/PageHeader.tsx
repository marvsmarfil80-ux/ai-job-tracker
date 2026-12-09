import type { ReactNode } from 'react'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}

export default function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-line pb-4 sm:mb-7 sm:pb-5 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <h1 className="wrap-break-word text-2xl text-ink">{title}</h1>
        {description && (
          <p className="mt-1.5 max-w-prose wrap-break-word text-sm text-ink-muted">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-end">
          {actions}
        </div>
      )}
    </header>
  )
}
