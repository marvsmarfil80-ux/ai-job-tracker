import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../types'
import PageHeader from '../components/PageHeader'
import SettingsSection from '../components/SettingsSection'
import SaveBar from '../components/SaveBar'
import SystemStatusCard from '../components/SystemStatusCard'
import ErrorState from '../components/ErrorState'
import SkeletonBlock from '../components/SkeletonBlock'
import {
  buildChanges,
  fetchSettings,
  fetchSystemStatus,
  isDirty,
  parseSettings,
  saveSettings,
  settingSections,
  toDraft,
  type FieldErrors,
  type SettingKey,
  type SettingSection,
  type SettingsDraft,
  type SettingsValues,
  type SystemStatus,
} from '../lib/settings'

const NETWORK_TEXT = 'Could not reach the server. Check that the backend is running, then try again.'

const BAD_DATA_TEXT = 'The server returned settings in an unexpected format.'

const FIX_FIELDS_TEXT = 'Fix the highlighted fields, then save again.'

const THRESHOLD_DETAIL = 'apply_threshold must be greater than maybe_threshold'

const cardShadow = 'shadow-[0_1px_3px_rgb(15_23_42/0.08),0_1px_2px_rgb(15_23_42/0.04)]'

const leftSections = settingSections.filter((section) => section.column === 'left')

const rightSections = settingSections.filter((section) => section.column === 'right')

const settingKeys = new Set<string>(settingSections.flatMap((section) => section.fields.map((field) => field.key)))

type Loaded<T> = {
  key: number
  data: T
}

type LoadError = {
  key: number
  message: string
}

type Notice = {
  tone: 'ok' | 'err'
  message: string
}

function errorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return NETWORK_TEXT
    if (error.status === 502 && error.detail === 'Request failed (502)') return NETWORK_TEXT
    if (error.validation === null && typeof error.detail === 'string' && error.detail !== '') return error.detail
  }
  return fallback
}

function cleanMessage(message: string): string {
  return message
    .replace(/^Value error, /, '')
    .replace(/^title_exclude_regex /, 'The pattern ')
    .replace(/^title_include_keywords /, 'The keyword list ')
    .replace(/^email_keyword_phrases /, 'The phrase list ')
}

function splitValidation(error: ApiError): { fields: FieldErrors; other: string[] } {
  const fields: FieldErrors = {}
  const other: string[] = []
  for (const item of error.validation ?? []) {
    const record = item as unknown as Record<string, unknown>
    const loc = record.loc
    const name = Array.isArray(loc) ? loc[loc.length - 1] : undefined
    const message = cleanMessage(typeof record.msg === 'string' ? record.msg : 'Invalid value.')
    if (typeof name === 'string' && settingKeys.has(name)) {
      fields[name as SettingKey] = message
    } else {
      other.push(message)
    }
  }
  return { fields, other }
}

function SettingsSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
      {[0, 1].map((column) => (
        <div key={column} className="space-y-6">
          {[0, 1].map((card) => (
            <div key={card} className={`rounded-card border border-line bg-surface px-5 pb-4 pt-4 ${cardShadow}`}>
              <div className="flex items-center gap-2.5 border-b border-line pb-3.5">
                <SkeletonBlock className="h-7 w-7" />
                <SkeletonBlock className="h-4 w-28" />
              </div>
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-between py-3">
                  <SkeletonBlock className="h-3.5 w-32" />
                  <SkeletonBlock className="h-7 w-20" />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default function Settings() {
  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<Loaded<SettingsValues> | null>(null)
  const [loadError, setLoadError] = useState<LoadError | null>(null)
  const [draft, setDraft] = useState<SettingsDraft | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [statusKey, setStatusKey] = useState(0)
  const [statusLoaded, setStatusLoaded] = useState<Loaded<SystemStatus> | null>(null)
  const [statusLoadError, setStatusLoadError] = useState<LoadError | null>(null)
  const savingRef = useRef(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const out = await fetchSettings()
        if (cancelled) return
        const parsed = parseSettings(out)
        if (parsed === null) {
          setLoadError({ key: reloadKey, message: BAD_DATA_TEXT })
          return
        }
        setLoaded({ key: reloadKey, data: parsed })
        setDraft(toDraft(parsed))
        setErrors({})
      } catch (error) {
        if (cancelled) return
        setLoadError({ key: reloadKey, message: errorText(error, 'Could not load settings.') })
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const out = await fetchSystemStatus()
        if (cancelled) return
        setStatusLoaded({ key: statusKey, data: out })
      } catch (error) {
        if (cancelled) return
        setStatusLoadError({ key: statusKey, message: errorText(error, 'Could not load the system status.') })
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [statusKey])

  const values = loaded?.data ?? null
  const ready = values !== null && draft !== null
  const listError = loadError !== null && loadError.key === reloadKey ? loadError.message : null
  const dirty = values !== null && draft !== null ? isDirty(draft, values) : false
  const statusError =
    statusLoadError !== null && statusLoadError.key === statusKey ? statusLoadError.message : null
  const statusRefreshing = statusError === null && (statusLoaded === null || statusLoaded.key !== statusKey)
  const statusData = statusError === null ? (statusLoaded?.data ?? null) : null
  const loadingText = !ready && listError === null ? 'Loading settings.' : ''

  function retryLoad() {
    setReloadKey((value) => value + 1)
  }

  function refreshStatus() {
    setStatusKey((value) => value + 1)
  }

  function handleChange(key: SettingKey, value: string | boolean) {
    setDraft((current) => (current === null ? current : ({ ...current, [key]: value } as SettingsDraft)))
    setNotice(null)
    setErrors((current) => {
      if (!(key in current)) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function handleDiscard() {
    if (values === null) return
    setDraft(toDraft(values))
    setErrors({})
    setNotice(null)
  }

  async function handleSave() {
    if (savingRef.current || values === null || draft === null) return
    const result = buildChanges(draft, values)
    if (Object.keys(result.errors).length > 0) {
      setErrors(result.errors)
      setNotice({ tone: 'err', message: FIX_FIELDS_TEXT })
      return
    }
    if (Object.keys(result.changes).length === 0) return
    savingRef.current = true
    setSaving(true)
    setNotice(null)
    try {
      const out = await saveSettings(result.changes)
      const parsed = parseSettings(out)
      if (parsed === null) {
        setNotice({ tone: 'err', message: BAD_DATA_TEXT })
        return
      }
      setLoaded({ key: reloadKey, data: parsed })
      setDraft(toDraft(parsed))
      setErrors({})
      setNotice({ tone: 'ok', message: 'Settings saved.' })
      refreshStatus()
    } catch (error) {
      if (error instanceof ApiError && error.detail === THRESHOLD_DETAIL) {
        setErrors({ apply_threshold: 'Must be higher than the maybe threshold.' })
        setNotice({ tone: 'err', message: 'The apply threshold must be higher than the maybe threshold.' })
      } else if (error instanceof ApiError && error.validation !== null) {
        const split = splitValidation(error)
        setErrors(split.fields)
        setNotice({ tone: 'err', message: split.other.length > 0 ? split.other.join(' ') : FIX_FIELDS_TEXT })
      } else {
        setNotice({ tone: 'err', message: errorText(error, 'Could not save settings.') })
      }
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function renderSection(section: SettingSection, currentDraft: SettingsDraft) {
    return (
      <SettingsSection
        key={section.id}
        section={section}
        draft={currentDraft}
        errors={errors}
        disabled={saving}
        onChange={handleChange}
      />
    )
  }

  function renderBody() {
    if (!ready && listError !== null) {
      return (
        <section className={`rounded-card border border-line bg-surface ${cardShadow}`}>
          <ErrorState message={listError} onRetry={retryLoad} />
        </section>
      )
    }
    if (draft === null || values === null) {
      return <SettingsSkeleton />
    }
    return (
      <>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
          <div className="space-y-6">{leftSections.map((section) => renderSection(section, draft))}</div>
          <div className="space-y-6">
            {rightSections.map((section) => renderSection(section, draft))}
            <SystemStatusCard
              status={statusData}
              error={statusError}
              refreshing={statusRefreshing}
              onRefresh={refreshStatus}
            />
          </div>
        </div>
        <SaveBar dirty={dirty} saving={saving} disabled={false} onSave={handleSave} onDiscard={handleDiscard} />
      </>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="RUNTIME SETTINGS"
        title="Settings"
        description="Tune how jobs are filtered and scored, and how email is synced."
      />
      <p role="status" className="sr-only">
        {loadingText}
      </p>
      {notice !== null && (
        <p
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={`mb-4 rounded-lg px-4 py-3 text-sm ${
            notice.tone === 'err' ? 'bg-err-soft text-err-ink' : 'bg-ok-soft text-ok-ink'
          }`}
        >
          {notice.message}
        </p>
      )}
      {renderBody()}
    </div>
  )
}
