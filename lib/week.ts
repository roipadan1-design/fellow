/** Date helpers for the week board. Dates are plain 'YYYY-MM-DD' strings. */

export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function isIsoDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Weeks run Sunday to Saturday. */
export function weekStart(iso: string): string {
  return addDays(iso, -new Date(`${iso}T00:00:00Z`).getUTCDay())
}

export function formatDay(iso: string, withYear = false): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`))
}

export function formatRange(from: string, until?: string | null, withYear = false): string {
  if (!until || until === from) return formatDay(from, withYear)
  return `${formatDay(from, withYear)} – ${formatDay(until, withYear)}`
}
