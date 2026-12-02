import type { SettingsValues, SystemStatus } from '../lib/settings'

export const sampleSettings: SettingsValues = {
  daily_score_cap: 100,
  apply_threshold: 70,
  maybe_threshold: 40,
  hunt_interval_hours: 6,
  score_interval_minutes: 30,
  score_batch_limit: 10,
  email_auto_status_min_confidence: 85,
  email_classify_daily_cap: 30,
  email_sync_lookback_days: 7,
  email_sync_timeout_seconds: 300,
  email_sync_interval_minutes: 120,
  scheduler_enabled: false,
  followup_reminders_enabled: true,
  email_auto_status_enabled: true,
  title_exclude_regex: 'senior|lead|manager',
  title_include_keywords: ['developer', 'engineer', 'automation'],
  email_broad_filter_enabled: false,
  email_company_match_days: 60,
  email_keyword_phrases: [
    'your application',
    'thank you for applying',
    'thanks for applying',
    'application received',
    'interview',
    'assessment',
    'job offer',
    'your candidacy',
    'next steps in your application',
  ],
}

export const sampleSystemStatus: SystemStatus = {
  status: 'ok',
  checked_at: '2026-11-30T00:45:00Z',
  database: { status: 'ok', schema_version: 'sample_revision' },
  groq: { api_key_configured: true, mock_mode: false },
  n8n: { status: 'ok', http_status: 200 },
  email_sync: {
    last_run_id: 19,
    last_run_status: 'done',
    last_run_finished_at: '2026-11-29T13:20:00Z',
    last_successful_run_at: '2026-11-29T13:20:00Z',
  },
  profile: { is_set: true },
  scheduler: { enabled: false, followup_reminders_enabled: true },
}
