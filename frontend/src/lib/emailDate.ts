const zone = 'Asia/Manila'

export function shortDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const sameYear =
    new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric' }).format(date) ===
    new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric' }).format(new Date())
  return new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}
