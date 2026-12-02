import type { ReactNode } from 'react'
import { Bell, Clock, ListFilter, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import SettingRow from './SettingRow'
import type { FieldErrors, SectionId, SettingKey, SettingSection, SettingsDraft } from '../lib/settings'

type SettingsSectionProps = {
  section: SettingSection
  draft: SettingsDraft
  errors: FieldErrors
  disabled: boolean
  onChange: (key: SettingKey, value: string | boolean) => void
}

const icons: Record<SectionId, ReactNode> = {
  scoring: <Sparkles size={15} aria-hidden="true" />,
  'title-filters': <ListFilter size={15} aria-hidden="true" />,
  scheduler: <Clock size={15} aria-hidden="true" />,
  reminders: <Bell size={15} aria-hidden="true" />,
  email: <Mail size={15} aria-hidden="true" />,
  'email-filter': <ShieldCheck size={15} aria-hidden="true" />,
}

export default function SettingsSection({ section, draft, errors, disabled, onChange }: SettingsSectionProps) {
  const headingId = `settings-${section.id}-heading`
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-card border border-line bg-surface px-5 pb-2 pt-4 shadow-[0_1px_3px_rgb(15_23_42/0.08),0_1px_2px_rgb(15_23_42/0.04)]"
    >
      <div className="flex items-center gap-2.5 border-b border-line pb-3.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-ink">
          {icons[section.id]}
        </span>
        <h2 id={headingId} className="text-[15px] font-medium tracking-tight text-ink">
          {section.title}
        </h2>
      </div>
      <ul className="divide-y divide-line">
        {section.fields.map((field) => (
          <li key={field.key} className="py-2.5">
            <SettingRow
              field={field}
              value={draft[field.key]}
              error={errors[field.key]}
              disabled={disabled}
              onChange={onChange}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
