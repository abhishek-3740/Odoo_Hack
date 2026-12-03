import { describe, expect, it } from 'vitest'

import {
  basisPointsToInput,
  formatBasisPoints,
  formatMoney,
  formatMoneyCompact,
  formatPercent,
  formatQuantity,
  inputToBasisPoints,
} from './money'

describe('formatMoney', () => {
  it('renders a decimal string without going through a float', () => {
    expect(formatMoney('39300.00', 'INR')).toBe('₹39,300.00')
    expect(formatMoney('0.10', 'INR')).toBe('₹0.10')
  })

  it('groups in the Indian convention', () => {
    // 12,34,567.00 — not 1,234,567.00. Getting this wrong is immediately
    // noticeable to the people this product is for.
    expect(formatMoney('1234567.00', 'INR')).toBe('₹12,34,567.00')
  })

  it('shows an em dash for an absent figure, never zero', () => {
    // "We do not have this number" and "this number is zero" are different
    // statements about a deal, and collapsing them is how a screen lies.
    expect(formatMoney(null, 'INR')).toBe('—')
    expect(formatMoney(undefined, 'INR')).toBe('—')
    expect(formatMoney('', 'INR')).toBe('—')
    expect(formatMoney('0.00', 'INR')).toBe('₹0.00')
  })

  it('uses a real minus sign for a negative, and can sign a positive delta', () => {
    expect(formatMoney('-500.00', 'INR')).toBe('−₹500.00')
    expect(formatMoney('500.00', 'INR', { signed: true })).toBe('+₹500.00')
    expect(formatMoney('-500.00', 'INR', { signed: true })).toBe('−₹500.00')
  })

  it('falls back to the currency code when there is no symbol for it', () => {
    expect(formatMoney('100.00', 'XYZ')).toBe('XYZ 100.00')
  })
})

describe('formatMoneyCompact', () => {
  it('uses lakh and crore for rupees', () => {
    expect(formatMoneyCompact('120000', 'INR')).toBe('₹1.20 L')
    expect(formatMoneyCompact('25000000', 'INR')).toBe('₹2.50 Cr')
    expect(formatMoneyCompact('4200', 'INR')).toBe('₹4.2k')
  })

  it('uses thousands and millions elsewhere', () => {
    expect(formatMoneyCompact('2500000', 'USD')).toBe('$2.50M')
  })
})

describe('basis points', () => {
  it('reads as a percentage', () => {
    expect(formatBasisPoints(1200)).toBe('12%')
    expect(formatBasisPoints(1250)).toBe('12.5%')
    expect(formatBasisPoints(0)).toBe('0%')
    expect(formatBasisPoints(null)).toBe('—')
  })

  it('round-trips through the editable input', () => {
    expect(basisPointsToInput(1250)).toBe('12.5')
    expect(basisPointsToInput(1200)).toBe('12')
    expect(basisPointsToInput(0)).toBe('')
    expect(inputToBasisPoints('12.5')).toBe(1250)
    expect(inputToBasisPoints('12')).toBe(1200)
    expect(inputToBasisPoints('')).toBe(0)
  })

  it('refuses a value the server would reject rather than sending it', () => {
    // The API bounds the field at 0–9999. Sending 100% and surfacing an opaque
    // validation error is worse than refusing the keystroke.
    expect(inputToBasisPoints('100')).toBeNull()
    expect(inputToBasisPoints('-5')).toBeNull()
    expect(inputToBasisPoints('abc')).toBeNull()
    expect(inputToBasisPoints('99.99')).toBe(9999)
  })
})

describe('quantities and percentages', () => {
  it('trims trailing zeros from a quantity but keeps precision', () => {
    expect(formatQuantity('3.000')).toBe('3')
    expect(formatQuantity('3.500')).toBe('3.5')
    expect(formatQuantity(null)).toBe('—')
  })

  it('formats a percentage the server already expressed as one', () => {
    expect(formatPercent('30.85')).toBe('30.9%')
    expect(formatPercent(null)).toBe('—')
  })
})
