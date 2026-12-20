import type { ComponentType } from 'react'

type IconComponent = ComponentType<{ size?: number | string; className?: string }>

const iconTones = {
  accent: 'text-accent-ink',
  info: 'text-info-ink',
  warn: 'text-warn-ink',
  ok: 'text-ok-ink',
  err: 'text-err-ink',
} as const

type StatCardProps = {
  label: string
  value: number
  icon: IconComponent
  tone?: keyof typeof iconTones
  compact?: boolean
}

export default function StatCard({ label, value, icon: Icon, tone = 'accent', compact = false }: StatCardProps) {
  return (
    <div className={`min-w-0 rounded-card border border-line bg-surface shadow-card ${compact ? 'px-4 py-3' : 'p-5'}`}>
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <span
          aria-hidden="true"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken ${iconTones[tone]}`}
        >
          <Icon size={16} />
        </span>
        <span className="min-w-0 wrap-break-word">{label}</span>
      </p>
      <p
        className={
          compact
            ? 'mt-2 font-display text-2xl tabular-nums text-ink'
            : 'mt-3 font-display text-4xl tabular-nums text-ink'
        }
      >
        {value}
      </p>
    </div>
  )
}
