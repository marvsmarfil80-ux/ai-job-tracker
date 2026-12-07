import type { ReactNode } from 'react'

const tones = {
  ok: 'text-ok-ink',
  info: 'text-info-ink',
  idle: 'text-idle-ink',
  warn: 'rounded-md bg-warn-soft px-2 py-0.5 text-warn-ink',
  err: 'rounded-md bg-err-soft px-2 py-0.5 text-err-ink',
} as const

type StatusBadgeProps = {
  tone: keyof typeof tones
  children: ReactNode
}

export default function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap text-[13px] font-medium ${tones[tone]}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  )
}
