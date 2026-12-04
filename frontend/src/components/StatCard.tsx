import type { ComponentType } from 'react'

type IconComponent = ComponentType<{ size?: number | string; className?: string }>

const chips = {
  accent: 'bg-accent-soft text-accent-soft-ink',
  info: 'bg-info-soft text-info-ink',
  warn: 'bg-warn-soft text-warn-ink',
  ok: 'bg-ok-soft text-ok-ink',
  err: 'bg-err-soft text-err-ink',
} as const

type StatCardProps = {
  label: string
  value: number
  icon: IconComponent
  tone?: keyof typeof chips
  compact?: boolean
}

export default function StatCard({ label, value, icon: Icon, tone = 'accent', compact = false }: StatCardProps) {
  return (
    <div
      className={`flex items-center rounded-card border border-line bg-surface shadow-card ${
        compact ? 'gap-3 px-4 py-3' : 'gap-4 p-5'
      }`}
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl ${compact ? 'h-9 w-9' : 'h-10 w-10'} ${chips[tone]}`}
      >
        <Icon size={compact ? 18 : 20} />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-ink-muted">{label}</p>
        <p className={compact ? 'font-display text-xl font-bold tabular-nums text-ink' : 'mt-1 font-display text-3xl font-bold tabular-nums text-ink'}>{value}</p>
      </div>
    </div>
  )
}
