import type { ReactNode } from 'react'
import {
  BellRing,
  CalendarClock,
  FileText,
  Gauge,
  ListFilter,
  Mail,
  MailCheck,
  MailSearch,
  Settings2,
  UserRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type SettingsBlockProps = {
  id: string
  title: string
  description: string
  aside?: ReactNode
  children: ReactNode
}

const titleIcons: Record<string, LucideIcon> = {
  'profile-text': UserRound,
  'resume-draft': FileText,
  'allowed-senders': MailCheck,
  'settings-scoring': Gauge,
  'settings-title-filters': ListFilter,
  'settings-scheduler': CalendarClock,
  'settings-reminders': BellRing,
  'settings-email': Mail,
  'settings-email-filter': MailSearch,
}

export default function SettingsBlock({ id, title, description, aside, children }: SettingsBlockProps) {
  const headingId = `${id}-heading`
  const Icon = titleIcons[id] ?? Settings2
  return (
    <section
      aria-labelledby={headingId}
      className="grid grid-cols-1 gap-3 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="min-w-0 lg:pt-1">
        <h2 id={headingId} className="flex items-center gap-2 text-lg text-ink">
          <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
          {title}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{description}</p>
        {aside}
      </div>
      <div className="min-w-0 rounded-card border border-line bg-surface shadow-card">{children}</div>
    </section>
  )
}
