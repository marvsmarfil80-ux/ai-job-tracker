import { useSyncExternalStore } from 'react'

const labels: Record<string, string> = {
  weworkremotely: 'We Work Remotely',
  remoteok: 'RemoteOK',
  remotive: 'Remotive',
  linkedin_email: 'LinkedIn alert',
  extension: 'Browser extension',
  manual: 'Added manually',
}

let badges: Record<string, string> = {}
const listeners = new Set<() => void>()

export function setSourceLabels(sources: { name: string; badge: string }[]) {
  const next: Record<string, string> = {}
  for (const source of sources) next[source.name] = source.badge
  badges = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readableRssName(source: string): string {
  return source
    .slice(4)
    .split('_')
    .filter((part) => part !== '')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function labelFor(source: string, map: Record<string, string>): string {
  if (Object.hasOwn(labels, source)) return labels[source]
  if (Object.hasOwn(map, source)) return map[source]
  if (source.startsWith('rss_')) return readableRssName(source)
  return source
}

export function sourceLabel(source: string): string {
  return labelFor(source, badges)
}

export function useSourceLabel(): (source: string) => string {
  const map = useSyncExternalStore(subscribe, () => badges)
  return (source: string) => labelFor(source, map)
}
