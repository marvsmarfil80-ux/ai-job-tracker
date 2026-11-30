import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import SettingsSection from '../components/SettingsSection'
import SaveBar from '../components/SaveBar'
import SystemStatusCard from '../components/SystemStatusCard'
import {
  buildChanges,
  isDirty,
  settingSections,
  toDraft,
  type FieldErrors,
  type SettingKey,
  type SettingsDraft,
  type SettingsValues,
} from '../lib/settings'
import { sampleSettings, sampleSystemStatus } from '../data/settingsSample'

const leftSections = settingSections.filter((section) => section.column === 'left')

const rightSections = settingSections.filter((section) => section.column === 'right')

export default function Settings() {
  const [values, setValues] = useState<SettingsValues>(sampleSettings)
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(sampleSettings))
  const [errors, setErrors] = useState<FieldErrors>({})
  const dirty = isDirty(draft, values)

  function handleChange(key: SettingKey, value: string | boolean) {
    setDraft((current) => ({ ...current, [key]: value }) as SettingsDraft)
    setErrors((current) => {
      if (!(key in current)) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function handleDiscard() {
    setDraft(toDraft(values))
    setErrors({})
  }

  function handleSave() {
    const result = buildChanges(draft, values)
    if (Object.keys(result.errors).length > 0) {
      setErrors(result.errors)
      return
    }
    const next: SettingsValues = { ...values, ...result.changes }
    setValues(next)
    setDraft(toDraft(next))
    setErrors({})
  }

  function renderSection(section: (typeof settingSections)[number]) {
    return (
      <SettingsSection
        key={section.id}
        section={section}
        draft={draft}
        errors={errors}
        disabled={false}
        onChange={handleChange}
      />
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="RUNTIME SETTINGS"
        title="Settings"
        description="Tune how jobs are filtered and scored, and how email is synced."
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
        <div className="space-y-6">{leftSections.map(renderSection)}</div>
        <div className="space-y-6">
          {rightSections.map(renderSection)}
          <SystemStatusCard
            status={sampleSystemStatus}
            error={null}
            refreshing={false}
            onRefresh={() => undefined}
          />
        </div>
      </div>
      <SaveBar dirty={dirty} saving={false} disabled={false} onSave={handleSave} onDiscard={handleDiscard} />
    </div>
  )
}
