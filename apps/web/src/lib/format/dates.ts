const dateFormats = new Map<string, Intl.DateTimeFormat>()
const localClock = () => new Date()
export function localDay(timezone: string, date = localClock()) {
  let f = dateFormats.get(timezone)
  if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }); dateFormats.set(timezone, f) }
  return f.format(date)
}
export const atUTC = (s: string) => new Date(s + 'T12:00:00Z')
export function isDay(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = atUTC(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export const dateLabel = (s: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  atUTC(s).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts })
export const plusDays = (s: string, n: number) => new Date(atUTC(s).getTime() + n * 86400000).toISOString().slice(0, 10)
export const weekStart = (s: string) => plusDays(s, -(atUTC(s).getUTCDay() + 6) % 7)
export const monthStart = (s: string) => s.slice(0, 7) + '-01'
