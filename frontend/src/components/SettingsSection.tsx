import SettingsBlock from './SettingsBlock'
import SettingRow from './SettingRow'
import type { FieldErrors, SettingKey, SettingSection, SettingsDraft } from '../lib/settings'

type SettingsSectionProps = {
  section: SettingSection
  draft: SettingsDraft
  errors: FieldErrors
  disabled: boolean
  onChange: (key: SettingKey, value: string | boolean) => void
}

export default function SettingsSection({ section, draft, errors, disabled, onChange }: SettingsSectionProps) {
  return (
    <SettingsBlock id={`settings-${section.id}`} title={section.title} description={section.description}>
      <ul className="divide-y divide-line px-5">
        {section.fields.map((field) => (
          <li key={field.key} className="py-4">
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
    </SettingsBlock>
  )
}
