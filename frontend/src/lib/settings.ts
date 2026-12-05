import { api } from './api'

export type NumberKey =
  | 'daily_score_cap'
  | 'apply_threshold'
  | 'maybe_threshold'
  | 'hunt_interval_hours'
  | 'score_interval_minutes'
  | 'score_batch_limit'
  | 'email_auto_status_min_confidence'
  | 'email_classify_daily_cap'
  | 'email_sync_lookback_days'
  | 'email_sync_timeout_seconds'
  | 'email_sync_interval_minutes'
  | 'email_company_match_days'

export type ToggleKey =
  | 'scheduler_enabled'
  | 'followup_reminders_enabled'
  | 'email_auto_status_enabled'
  | 'email_broad_filter_enabled'

export type SettingKey =
  | NumberKey
  | ToggleKey
  | 'title_exclude_regex'
  | 'title_include_keywords'
  | 'email_keyword_phrases'

export type SettingsValues = Record<NumberKey, number> &
  Record<ToggleKey, boolean> & {
    title_exclude_regex: string
    title_include_keywords: string[]
    email_keyword_phrases: string[]
  }

export type SettingsDraft = Record<NumberKey, string> &
  Record<ToggleKey, boolean> & {
    title_exclude_regex: string
    title_include_keywords: string
    email_keyword_phrases: string
  }

export type SettingsChanges = Partial<SettingsValues>

export type FieldErrors = Partial<Record<SettingKey, string>>

export type SettingEntry = {
  value: unknown
  description: string
}

export type SettingsOut = {
  settings: Record<string, SettingEntry>
}

export type SystemStatus = {
  status: 'ok' | 'degraded'
  checked_at: string
  database: { status: 'ok' | 'error'; schema_version: string | null }
  groq: { api_key_configured: boolean; mock_mode: boolean }
  n8n: { status: 'ok' | 'error' | 'not_configured'; http_status: number | null }
  email_sync: {
    last_run_id: number | null
    last_run_status: 'running' | 'done' | 'error' | null
    last_run_finished_at: string | null
    last_successful_run_at: string | null
  }
  profile: { is_set: boolean }
  scheduler: { enabled: boolean; followup_reminders_enabled: boolean }
}

export type NumberField = {
  kind: 'number'
  key: NumberKey
  label: string
  unit: string
  min: number
  max: number
  help: string
}

export type ToggleField = {
  kind: 'toggle'
  key: ToggleKey
  label: string
  help: string
}

export type TextField = {
  kind: 'text'
  key: 'title_exclude_regex'
  label: string
  maxLength: number
  help: string
}

export type KeywordsField = {
  kind: 'keywords'
  key: 'title_include_keywords' | 'email_keyword_phrases'
  label: string
  placeholder: string
  help: string
}

export type SettingField = NumberField | ToggleField | TextField | KeywordsField

export type SectionId = 'scoring' | 'title-filters' | 'scheduler' | 'reminders' | 'email' | 'email-filter'

export type SettingSection = {
  id: SectionId
  title: string
  description: string
  fields: SettingField[]
}

export const REGEX_MAX_LENGTH = 500

export const KEYWORDS_MAX = 50

export const KEYWORD_MAX_LENGTH = 50

export const PHRASES_MAX = 50

export const PHRASE_MIN_LENGTH = 3

export const PHRASE_MAX_LENGTH = 60

const PHRASE_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9' -]*[A-Za-z0-9])?$/

export const numberKeys: NumberKey[] = [
  'daily_score_cap',
  'apply_threshold',
  'maybe_threshold',
  'hunt_interval_hours',
  'score_interval_minutes',
  'score_batch_limit',
  'email_auto_status_min_confidence',
  'email_classify_daily_cap',
  'email_sync_lookback_days',
  'email_sync_timeout_seconds',
  'email_sync_interval_minutes',
  'email_company_match_days',
]

export const toggleKeys: ToggleKey[] = [
  'scheduler_enabled',
  'followup_reminders_enabled',
  'email_auto_status_enabled',
  'email_broad_filter_enabled',
]

export const settingSections: SettingSection[] = [
  {
    id: 'scoring',
    title: 'Scoring',
    description: 'How many jobs the AI scores per day and where the Apply, Maybe and Skip lines fall.',
    fields: [
      {
        kind: 'number',
        key: 'daily_score_cap',
        label: 'Daily scoring cap',
        unit: 'jobs',
        min: 1,
        max: 300,
        help: 'Maximum AI scoring calls per day. The count resets at 8:00 AM Manila time.',
      },
      {
        kind: 'number',
        key: 'apply_threshold',
        label: 'Apply threshold',
        unit: '',
        min: 1,
        max: 100,
        help: 'Scores at or above this get the Apply verdict. Must be higher than the maybe threshold.',
      },
      {
        kind: 'number',
        key: 'maybe_threshold',
        label: 'Maybe threshold',
        unit: '',
        min: 0,
        max: 99,
        help: 'Scores from this up to the apply threshold get Maybe. Lower scores are Skip.',
      },
    ],
  },
  {
    id: 'title-filters',
    title: 'Title filters',
    description: 'Cheap checks on job titles that run before any AI call.',
    fields: [
      {
        kind: 'text',
        key: 'title_exclude_regex',
        label: 'Exclude pattern',
        maxLength: REGEX_MAX_LENGTH,
        help: 'Case-insensitive regular expression. Matching job titles are filtered out before scoring.',
      },
      {
        kind: 'keywords',
        key: 'title_include_keywords',
        label: 'Include keywords',
        placeholder: 'python, react, automation',
        help: 'Separate keywords with commas. A title must contain at least one of them, except priority 1 jobs.',
      },
    ],
  },
  {
    id: 'scheduler',
    title: 'Scheduler',
    description: 'Run hunts, scoring and email sync automatically in the background.',
    fields: [
      {
        kind: 'toggle',
        key: 'scheduler_enabled',
        label: 'Scheduler',
        help: 'Runs hunts, scoring and email sync automatically.',
      },
      {
        kind: 'number',
        key: 'hunt_interval_hours',
        label: 'Hunt interval',
        unit: 'hours',
        min: 1,
        max: 24,
        help: 'Hours between automatic hunts. Per-source daily limits still apply.',
      },
      {
        kind: 'number',
        key: 'score_interval_minutes',
        label: 'Scoring interval',
        unit: 'minutes',
        min: 5,
        max: 240,
        help: 'Minutes between automatic scoring runs.',
      },
      {
        kind: 'number',
        key: 'score_batch_limit',
        label: 'Batch size',
        unit: '',
        min: 1,
        max: 20,
        help: 'Maximum AI scoring calls per automatic run.',
      },
    ],
  },
  {
    id: 'reminders',
    title: 'Follow-up reminders',
    description: 'Get notified when a follow-up is overdue.',
    fields: [
      {
        kind: 'toggle',
        key: 'followup_reminders_enabled',
        label: 'Reminders',
        help: 'Notifies you about overdue follow-ups, even with the scheduler off.',
      },
    ],
  },
  {
    id: 'email',
    title: 'Email',
    description: 'How application emails are classified and when they may change a status.',
    fields: [
      {
        kind: 'toggle',
        key: 'email_auto_status_enabled',
        label: 'Auto-status updates',
        help: 'Lets an email change an application status. Off means notification only.',
      },
      {
        kind: 'number',
        key: 'email_auto_status_min_confidence',
        label: 'Minimum confidence',
        unit: '%',
        min: 50,
        max: 100,
        help: 'Minimum AI confidence needed for an automatic status change.',
      },
      {
        kind: 'number',
        key: 'email_classify_daily_cap',
        label: 'Daily classify cap',
        unit: 'emails',
        min: 1,
        max: 100,
        help: 'Maximum AI email classifications per day, separate from the scoring cap. Resets at 8:00 AM Manila time.',
      },
      {
        kind: 'number',
        key: 'email_sync_lookback_days',
        label: 'Lookback',
        unit: 'days',
        min: 1,
        max: 30,
        help: 'Days of Gmail history read on the very first sync.',
      },
      {
        kind: 'number',
        key: 'email_sync_interval_minutes',
        label: 'Sync interval',
        unit: 'minutes',
        min: 15,
        max: 1440,
        help: 'Minutes between automatic email syncs. Only runs when the scheduler is on.',
      },
      {
        kind: 'number',
        key: 'email_sync_timeout_seconds',
        label: 'Sync timeout',
        unit: 'seconds',
        min: 60,
        max: 900,
        help: 'Seconds to wait for the email importer before a sync is marked as failed.',
      },
    ],
  },
  {
    id: 'email-filter',
    title: 'Email filter',
    description: 'Choose which Gmail messages are fetched besides allowed senders. Gmail stays read-only.',
    fields: [
      {
        kind: 'toggle',
        key: 'email_broad_filter_enabled',
        label: 'Catch job emails from any sender',
        help: 'Also fetches emails whose subject names a company you applied to or has a keyword phrase. Run a preview before turning it on.',
      },
      {
        kind: 'number',
        key: 'email_company_match_days',
        label: 'Company match window',
        unit: 'days',
        min: 7,
        max: 365,
        help: 'Applications from this many days back are used for company matching. Rejected and withdrawn ones are ignored.',
      },
      {
        kind: 'keywords',
        key: 'email_keyword_phrases',
        label: 'Keyword phrases',
        placeholder: 'your application, interview, job offer',
        help: 'Separate phrases with commas, 3 to 60 characters each. Letters, digits, spaces, hyphens and apostrophes only.',
      },
    ],
  },
]

const numberFields: NumberField[] = settingSections
  .flatMap((section) => section.fields)
  .filter((field): field is NumberField => field.kind === 'number')

export const numberOptions: Record<NumberKey, number[]> = {
  daily_score_cap: [25, 50, 75, 100, 150, 200, 250, 300],
  apply_threshold: [50, 55, 60, 65, 70, 75, 80, 85, 90, 95],
  maybe_threshold: [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80],
  hunt_interval_hours: [1, 2, 3, 4, 6, 8, 12, 24],
  score_interval_minutes: [5, 10, 15, 30, 45, 60, 90, 120, 180, 240],
  score_batch_limit: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  email_auto_status_min_confidence: [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100],
  email_classify_daily_cap: [10, 20, 30, 40, 50, 75, 100],
  email_sync_lookback_days: [1, 3, 7, 14, 21, 30],
  email_sync_timeout_seconds: [60, 120, 180, 300, 450, 600, 900],
  email_sync_interval_minutes: [15, 30, 60, 120, 180, 240, 360, 720, 1440],
  email_company_match_days: [7, 14, 30, 60, 90, 180, 365],
}

export function optionsFor(key: NumberKey, current: string): number[] {
  const list = numberOptions[key]
  const text = current.trim()
  if (!/^\d+$/.test(text)) return list
  const value = Number(text)
  if (list.includes(value)) return list
  return [...list, value].sort((a, b) => a - b)
}

export function optionLabel(field: NumberField, value: number): string {
  if (field.unit === '') return String(value)
  if (field.unit === '%') return `${value}%`
  return `${value} ${field.unit}`
}

function isWholeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

export function parseSettings(out: SettingsOut): SettingsValues | null {
  const raw = out.settings
  const values: Record<string, unknown> = {}
  for (const key of numberKeys) {
    const value = raw[key]?.value
    if (!isWholeNumber(value)) return null
    values[key] = value
  }
  for (const key of toggleKeys) {
    const value = raw[key]?.value
    if (typeof value !== 'boolean') return null
    values[key] = value
  }
  const regex = raw.title_exclude_regex?.value
  const keywords = raw.title_include_keywords?.value
  const phrases = raw.email_keyword_phrases?.value
  if (typeof regex !== 'string') return null
  if (!isStringList(keywords)) return null
  if (!isStringList(phrases)) return null
  values.title_exclude_regex = regex
  values.title_include_keywords = keywords
  values.email_keyword_phrases = phrases
  return values as unknown as SettingsValues
}

export function toDraft(values: SettingsValues): SettingsDraft {
  const draft: Record<string, string | boolean> = {}
  for (const key of numberKeys) draft[key] = String(values[key])
  for (const key of toggleKeys) draft[key] = values[key]
  draft.title_exclude_regex = values.title_exclude_regex
  draft.title_include_keywords = values.title_include_keywords.join(', ')
  draft.email_keyword_phrases = values.email_keyword_phrases.join(', ')
  return draft as unknown as SettingsDraft
}

export function splitKeywords(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
}

export function splitPhrases(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.split(/\s+/).filter((part) => part !== '').join(' '))
    .filter((item) => item !== '')
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

export function isDirty(draft: SettingsDraft, values: SettingsValues): boolean {
  for (const key of numberKeys) {
    if (draft[key].trim() !== String(values[key])) return true
  }
  for (const key of toggleKeys) {
    if (draft[key] !== values[key]) return true
  }
  if (draft.title_exclude_regex !== values.title_exclude_regex) return true
  if (!sameList(splitKeywords(draft.title_include_keywords), values.title_include_keywords)) return true
  return !sameList(splitPhrases(draft.email_keyword_phrases), values.email_keyword_phrases)
}

export function buildChanges(
  draft: SettingsDraft,
  values: SettingsValues,
): { changes: SettingsChanges; errors: FieldErrors } {
  const changes: SettingsChanges = {}
  const errors: FieldErrors = {}

  for (const field of numberFields) {
    const text = draft[field.key].trim()
    if (text === String(values[field.key])) continue
    const rangeText = `Enter a whole number from ${field.min} to ${field.max}.`
    if (!/^\d+$/.test(text)) {
      errors[field.key] = rangeText
      continue
    }
    const value = Number(text)
    if (value < field.min || value > field.max) {
      errors[field.key] = rangeText
      continue
    }
    if (value !== values[field.key]) changes[field.key] = value
  }

  for (const key of toggleKeys) {
    if (draft[key] !== values[key]) changes[key] = draft[key]
  }

  if (draft.title_exclude_regex !== values.title_exclude_regex) {
    const text = draft.title_exclude_regex
    if (text.trim() === '') {
      errors.title_exclude_regex = 'Enter a pattern.'
    } else if (text.length > REGEX_MAX_LENGTH) {
      errors.title_exclude_regex = `Use ${REGEX_MAX_LENGTH} characters or fewer.`
    } else {
      changes.title_exclude_regex = text
    }
  }

  const keywords = splitKeywords(draft.title_include_keywords)
  if (!sameList(keywords, values.title_include_keywords)) {
    const lowered = keywords.map((item) => item.toLowerCase())
    if (keywords.length === 0) {
      errors.title_include_keywords = 'Enter at least one keyword.'
    } else if (keywords.length > KEYWORDS_MAX) {
      errors.title_include_keywords = `Use ${KEYWORDS_MAX} keywords or fewer.`
    } else if (keywords.some((item) => item.length > KEYWORD_MAX_LENGTH)) {
      errors.title_include_keywords = `Each keyword must be ${KEYWORD_MAX_LENGTH} characters or fewer.`
    } else if (new Set(lowered).size !== lowered.length) {
      errors.title_include_keywords = 'Remove duplicate keywords.'
    } else {
      changes.title_include_keywords = keywords
    }
  }

  const phrases = splitPhrases(draft.email_keyword_phrases)
  if (!sameList(phrases, values.email_keyword_phrases)) {
    const lowered = phrases.map((item) => item.toLowerCase())
    if (phrases.length === 0) {
      errors.email_keyword_phrases = 'Enter at least one phrase.'
    } else if (phrases.length > PHRASES_MAX) {
      errors.email_keyword_phrases = `Use ${PHRASES_MAX} phrases or fewer.`
    } else if (phrases.some((item) => item.length < PHRASE_MIN_LENGTH || item.length > PHRASE_MAX_LENGTH)) {
      errors.email_keyword_phrases = `Each phrase must be ${PHRASE_MIN_LENGTH} to ${PHRASE_MAX_LENGTH} characters.`
    } else if (phrases.some((item) => !PHRASE_PATTERN.test(item))) {
      errors.email_keyword_phrases =
        'Use only letters, digits, spaces, hyphens and apostrophes, starting and ending with a letter or digit.'
    } else if (new Set(lowered).size !== lowered.length) {
      errors.email_keyword_phrases = 'Remove duplicate phrases.'
    } else {
      changes.email_keyword_phrases = phrases
    }
  }

  return { changes, errors }
}

export function fetchSettings(): Promise<SettingsOut> {
  return api.get<SettingsOut>('/settings')
}

export function saveSettings(changes: SettingsChanges): Promise<SettingsOut> {
  return api.patch<SettingsOut>('/settings', changes)
}

export function fetchSystemStatus(): Promise<SystemStatus> {
  return api.get<SystemStatus>('/system/status')
}