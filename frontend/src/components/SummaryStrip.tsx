import { CircleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type SummaryTone = 'ok' | 'warn' | 'err' | 'info' | 'idle'

export type SummaryItem = {
  key: string
  label: string
  value: number | null
  caption: string
  icon: LucideIcon
  tone: SummaryTone
  attention?: boolean
}

type SummaryStripProps = {
  ariaLabel: string
  items: SummaryItem[]
}

const toneStyles: Record<SummaryTone, { chip: string; ink: string }> = {
  ok: { chip: 'bg-ok-soft text-ok-ink', ink: 'text-ok-ink' },
  warn: { chip: 'bg-warn-soft text-warn-ink', ink: 'text-warn-ink' },
  err: { chip: 'bg-err-soft text-err-ink', ink: 'text-err-ink' },
  info: { chip: 'bg-info-soft text-info-ink', ink: 'text-info-ink' },
  idle: { chip: 'bg-idle-soft text-idle-ink', ink: 'text-idle-ink' },
}

export default function SummaryStrip({ ariaLabel, items }: SummaryStripProps) {
  return (
    <section aria-label={ariaLabel}>
      <dl className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-card bg-surface shadow-card">
        {items.map(({ key, label, value, caption, icon: Icon, tone, attention = false }) => {
          const styles = toneStyles[tone]
          return (
            <div key={key} className="flex min-w-0 flex-col p-3 sm:p-5">
              <span
                aria-hidden="true"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:h-10 sm:w-10 ${styles.chip}`}
              >
                <Icon aria-hidden="true" className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <dt className="mt-2 min-w-0 text-xs text-ink-muted sm:mt-3 sm:text-sm">
                <span className="block truncate">{label}</span>
                {attention && (
                  <span className={`mt-1 hidden items-center gap-1 text-xs sm:flex ${styles.ink}`}>
                    <CircleAlert size={14} aria-hidden="true" className="shrink-0" />
                    Needs attention
                  </span>
                )}
              </dt>
              <dd
                className={`mt-1 font-display text-2xl tabular-nums sm:text-3xl ${
                  attention ? styles.ink : 'text-ink'
                }`}
              >
                {value ?? '-'}
                {attention && (
                  <span className={`mt-1 flex items-center gap-1 text-xs sm:hidden ${styles.ink}`}>
                    <CircleAlert size={14} aria-hidden="true" className="shrink-0" />
                    Needs attention
                  </span>
                )}
              </dd>
              <p className="mt-1 hidden text-[13px] text-ink-subtle sm:block">{caption}</p>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
