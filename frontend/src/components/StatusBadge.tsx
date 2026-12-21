import type { ReactNode } from 'react'

const dots = {
  ok: 'bg-ok-ink',
  info: 'bg-info-ink',
  idle: 'bg-idle-ink',
  warn: 'bg-warn-ink',
  err: 'bg-err-ink',
} as const

type StatusBadgeProps = {
  tone: keyof typeof dots
  children: ReactNode
}

export default function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <span className="inline-flex w-fit min-w-28 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-idle-soft px-2.5 py-0.5 text-[13px] font-medium text-ink">
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dots[tone]}`} />
      {children}
    </span>
  )
}
