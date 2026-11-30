import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import SettingsSection from '../components/SettingsSection'
import { settingSections, toDraft, type SettingKey, type SettingsDraft } from '../lib/settings'
import { sampleSettings } from '../data/settingsSample'

const leftSections = settingSections.filter((section) => section.column === 'left')

const rightSections = settingSections.filter((section) => section.column === 'right')

export default function Settings() {
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(sampleSettings))

  function handleChange(key: SettingKey, value: string | boolean) {
    setDraft((current) => ({ ...current, [key]: value }) as SettingsDraft)
  }

  return (
    <div>
      <PageHeader
        eyebrow="RUNTIME SETTINGS"
        title="Settings"
        description="Tune how jobs are filtered and scored, and how email is synced."
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
        <div className="space-y-6">
          {leftSections.map((section) => (
            <SettingsSection
              key={section.id}
              section={section}
              draft={draft}
              errors={{}}
              disabled={false}
              onChange={handleChange}
            />
          ))}
        </div>
        <div className="space-y-6">
          {rightSections.map((section) => (
            <SettingsSection
              key={section.id}
              section={section}
              draft={draft}
              errors={{}}
              disabled={false}
              onChange={handleChange}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
