import { describe, expect, it } from 'vitest'

import {
  businessDatePlusDays,
  daysUntilBusinessDate,
  formatBusinessDate,
  formatBusinessDateShort,
  formatTimestamp,
  isPast,
  todayAsBusinessDate,
} from './dates'

describe('business dates', () => {
  it('formats a calendar date without shifting it through a timezone', () => {
    // The bug this guards: `new Date('2026-03-31')` parses as UTC midnight, so
    // anywhere west of Greenwich it renders as 30 March. A quotation's validity
    // date being a day early is not a cosmetic problem.
    expect(formatBusinessDate('2026-03-31')).toBe('31 Mar 2026')
    expect(formatBusinessDate('2026-01-01')).toBe('1 Jan 2026')
    expect(formatBusinessDateShort('2026-12-25')).toBe('25 Dec')
  })

  it('shows an em dash rather than inventing a date', () => {
    expect(formatBusinessDate(null)).toBe('—')
    expect(formatBusinessDate(undefined)).toBe('—')
    expect(formatBusinessDate('')).toBe('—')
  })

  it('returns the input unchanged when it is not a business date', () => {
    expect(formatBusinessDate('not-a-date')).toBe('not-a-date')
  })

  it('produces today and an offset in the same shape the API uses', () => {
    expect(todayAsBusinessDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(businessDatePlusDays(30)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(daysUntilBusinessDate(todayAsBusinessDate())).toBe(0)
    expect(daysUntilBusinessDate(businessDatePlusDays(7))).toBe(7)
    expect(daysUntilBusinessDate(businessDatePlusDays(-3))).toBe(-3)
  })
})

describe('timestamps', () => {
  it('formats an instant', () => {
    expect(formatTimestamp('2026-09-07T13:12:45.918Z')).toMatch(/2026/)
  })

  it('treats the literal text "null" as absent', () => {
    // Several endpoints stringify optional instants with String.valueOf, so the
    // text "null" genuinely arrives in a JSON string field.
    expect(formatTimestamp('null')).toBe('—')
    expect(formatTimestamp(null)).toBe('—')
    expect(isPast('null')).toBe(false)
  })

  it('knows what is already past', () => {
    expect(isPast('2000-01-01T00:00:00Z')).toBe(true)
    expect(isPast('2999-01-01T00:00:00Z')).toBe(false)
    expect(isPast(null)).toBe(false)
  })
})
