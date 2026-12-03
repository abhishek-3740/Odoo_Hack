/**
 * Money and percentages.
 *
 * The server sends money as a decimal string in major units ("39300.00") and
 * discounts as integer basis points (12% is exactly 1200). Both conventions are
 * preserved here rather than converted to floats and back: `0.1 + 0.2` is the
 * classic reason a total renders as `39300.000000000004`, and a quotation is
 * exactly the kind of document where that is unacceptable.
 *
 * Nothing in this file computes a total. Every figure a user sees comes from
 * the server; these functions only format what arrived.
 */

/** What the API sends for an amount: a decimal string, or null when absent. */
export type Decimal = string | number | null | undefined

const LOCALE = 'en-IN'

/**
 * Currency symbols we render ourselves.
 *
 * `Intl.NumberFormat` with `style: 'currency'` is correct but produces "₹39,300.00"
 * with a non-breaking space in some engines and "INR 39,300.00" in others. Because
 * these figures sit in aligned columns, the symbol is placed deterministically and
 * only the number is delegated to `Intl`.
 */
const SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  SGD: 'S$',
}

export function currencySymbol(currency: string | null | undefined): string {
  if (!currency) return ''
  return SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `
}

function toNumber(value: Decimal): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

export interface MoneyFormatOptions {
  /** Hide the currency symbol — for columns that carry it in the header. */
  bare?: boolean
  /** Drop the decimal part for headline figures. Never for an invoice line. */
  round?: boolean
  /** What to render when the value is absent. Defaults to an em dash. */
  fallback?: string
  /** Always show a leading + or −. Used for deltas and adjustments. */
  signed?: boolean
}

/**
 * Formats an amount for display.
 *
 * A missing amount renders as "—", never as zero. "We do not have this figure"
 * and "this figure is zero" are different statements about a deal, and
 * collapsing them is how a dashboard ends up quietly lying.
 */
export function formatMoney(
  value: Decimal,
  currency: string | null | undefined = 'INR',
  options: MoneyFormatOptions = {},
): string {
  const { bare = false, round = false, fallback = '—', signed = false } = options
  const n = toNumber(value)
  if (n === null) return fallback

  const digits = round ? 0 : 2
  const body = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(n))

  const sign = n < 0 ? '−' : signed && n > 0 ? '+' : ''
  return `${sign}${bare ? '' : currencySymbol(currency)}${body}`
}

/** A compact form for tiles and chart axes: ₹39.3L, ₹1.2Cr. Indian grouping. */
export function formatMoneyCompact(
  value: Decimal,
  currency: string | null | undefined = 'INR',
): string {
  const n = toNumber(value)
  if (n === null) return '—'
  const symbol = currencySymbol(currency)
  const abs = Math.abs(n)
  const sign = n < 0 ? '−' : ''

  if (currency?.toUpperCase() === 'INR') {
    if (abs >= 1_00_00_000) return `${sign}${symbol}${(abs / 1_00_00_000).toFixed(2)} Cr`
    if (abs >= 1_00_000) return `${sign}${symbol}${(abs / 1_00_000).toFixed(2)} L`
    if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`
    return `${sign}${symbol}${abs.toFixed(0)}`
  }
  if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`
  if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`
  return `${sign}${symbol}${abs.toFixed(0)}`
}

/** A quantity: up to three decimals, trailing zeros trimmed. */
export function formatQuantity(value: Decimal, fallback = '—'): string {
  const n = toNumber(value)
  if (n === null) return fallback
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(n)
}

/** A count. */
export function formatCount(value: number | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return fallback
  return new Intl.NumberFormat(LOCALE).format(value)
}

/**
 * A percentage the server already expressed as a percentage (30.85 → "30.9%").
 * Distinct from {@link formatBasisPoints}, which converts.
 */
export function formatPercent(value: Decimal, digits = 1, fallback = '—'): string {
  const n = toNumber(value)
  if (n === null) return fallback
  return `${n.toFixed(digits)}%`
}

/** Percentage points — the unit risk thresholds are measured in. */
export function formatPoints(value: Decimal, digits = 1, fallback = '—'): string {
  const n = toNumber(value)
  if (n === null) return fallback
  return `${n.toFixed(digits)} pp`
}

// ------------------------------------------------------------ basis points

/**
 * Basis points to a display percentage. 1200 → "12%", 1250 → "12.5%".
 * Integer division by 100 keeps the value exact; the string trims noise.
 */
export function formatBasisPoints(bp: number | null | undefined, fallback = '—'): string {
  if (bp === null || bp === undefined || !Number.isFinite(bp)) return fallback
  const percent = bp / 100
  const text = Number.isInteger(percent) ? percent.toFixed(0) : percent.toFixed(2).replace(/0$/, '')
  return `${text}%`
}

/** The editable percent behind a basis-point field. 1250 → "12.5". */
export function basisPointsToInput(bp: number | null | undefined): string {
  if (bp === null || bp === undefined || bp === 0) return ''
  const percent = bp / 100
  return Number.isInteger(percent) ? String(percent) : percent.toFixed(2).replace(/0+$/, '')
}

/**
 * A typed percent back to basis points, rounded to the nearest whole point.
 *
 * Returns null for anything that is not a usable number so a caller can refuse
 * the edit instead of sending `NaN` — the server bounds the field at 0–9999 and
 * a wrong guess here would surface as an opaque validation error.
 */
export function inputToBasisPoints(input: string): number | null {
  const trimmed = input.trim()
  if (trimmed === '') return 0
  const n = Number(trimmed)
  if (!Number.isFinite(n) || n < 0) return null
  const bp = Math.round(n * 100)
  return bp > 9999 ? null : bp
}
