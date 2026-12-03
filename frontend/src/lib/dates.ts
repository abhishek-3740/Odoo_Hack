/**
 * Dates and timestamps.
 *
 * The API sends two genuinely different things and they must not be conflated:
 *
 *  - **Business dates** — `validUntil`, `issueDate`, `coverageStart` — arrive as
 *    `YYYY-MM-DD`. They are calendar facts with no time and no zone. Passing one
 *    through `new Date('2026-03-31')` parses it as UTC midnight, which in any
 *    timezone west of Greenwich renders as 30 March. Those are formatted by
 *    reading the string, never by constructing a Date.
 *  - **Instants** — `createdAt`, `confirmedAt` — arrive as ISO-8601 with a zone
 *    and are formatted in the viewer's locale and timezone.
 */

const LOCALE = 'en-IN'

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

/** True for the `YYYY-MM-DD` shape the API uses for business dates. */
const BUSINESS_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Formats a business date without ever building a Date. "2026-03-31" → "31 Mar 2026".
 */
export function formatBusinessDate(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback
  const match = BUSINESS_DATE.exec(value.slice(0, 10))
  if (!match) return value
  const [, year, month, day] = match
  const monthName = MONTHS[Number(month) - 1] ?? month
  return `${Number(day)} ${monthName} ${year}`
}

/** "31 Mar" — for axes and dense tables where the year is already established. */
export function formatBusinessDateShort(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback
  const match = BUSINESS_DATE.exec(value.slice(0, 10))
  if (!match) return value
  const [, , month, day] = match
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? month}`
}

/** Today as `YYYY-MM-DD` in the viewer's own calendar, for date input defaults. */
export function todayAsBusinessDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** N days from today as `YYYY-MM-DD`. Used for default validity windows. */
export function businessDatePlusDays(days: number): string {
  const now = new Date()
  now.setDate(now.getDate() + days)
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** Whole days from today to a business date. Negative once the date has passed. */
export function daysUntilBusinessDate(value: string | null | undefined): number | null {
  if (!value) return null
  const match = BUSINESS_DATE.exec(value.slice(0, 10))
  if (!match) return null
  const [, year, month, day] = match
  const target = Date.UTC(Number(year), Number(month) - 1, Number(day))
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - today) / 86_400_000)
}

// ------------------------------------------------------------- timestamps

function parseInstant(value: string | null | undefined): Date | null {
  if (!value) return null
  // The backend stringifies some optional instants with String.valueOf, so a
  // literal "null" can arrive in a JSON string field.
  if (value === 'null' || value === 'undefined') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "7 Sep 2026, 18:42" in the viewer's zone. */
export function formatTimestamp(value: string | null | undefined, fallback = '—'): string {
  const date = parseInstant(value)
  if (!date) return fallback
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** "18:42" — for entries already grouped under a day heading. */
export function formatTimeOfDay(value: string | null | undefined, fallback = '—'): string {
  const date = parseInstant(value)
  if (!date) return fallback
  return new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(date)
}

const RELATIVE = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })
const RELATIVE_STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['second', 60],
  ['minute', 60],
  ['hour', 24],
  ['day', 7],
  ['week', 4.348],
  ['month', 12],
  ['year', Number.POSITIVE_INFINITY],
]

/** "3 minutes ago", "in 2 days". Absolute time stays available in a title. */
export function formatRelative(value: string | null | undefined, fallback = '—'): string {
  const date = parseInstant(value)
  if (!date) return fallback
  let delta = (date.getTime() - Date.now()) / 1000
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(delta) < size) return RELATIVE.format(Math.round(delta), unit)
    delta /= size
  }
  return RELATIVE.format(Math.round(delta), 'year')
}

/** True when the instant is in the past. Null-safe; absent is not overdue. */
export function isPast(value: string | null | undefined): boolean {
  const date = parseInstant(value)
  return date !== null && date.getTime() < Date.now()
}
