import type { ReactNode } from 'react'

type SettingsBlockProps = {
  id: string
  title: string
  description: string
  aside?: ReactNode
  children: ReactNode
}

export default function SettingsBlock({ id, title, description, aside, children }: SettingsBlockProps) {
  const headingId = `${id}-heading`
  return (
    <section
      aria-labelledby={headingId}
      className="grid grid-cols-1 gap-3 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="min-w-0 lg:pt-1">
        <h2 id={headingId} className="text-lg tracking-tight text-ink">
          {title}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{description}</p>
        {aside}
      </div>
      <div className="min-w-0 rounded-card border border-line bg-surface shadow-card">{children}</div>
    </section>
  )
}
