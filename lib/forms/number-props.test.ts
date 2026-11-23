// Unit tests for the shared number props and parsing.

import { describe, expect, it } from 'vitest'
import {
  MAX_PRICE_NAIRA,
  MONEY_INPUT_PROPS,
  WEIGHT_INPUT_PROPS,
  YEAR_INPUT_PROPS,
  normalizeNumberInput,
  parseNumberInRange,
  parseOptionalNumberInRange,
} from './number-props'

const price = {
  min: 1,
  max: MAX_PRICE_NAIRA,
  label: 'The price',
}

describe('number input props', () => {
  it('uses whole units with no step mismatch for money', () => {
    expect(MONEY_INPUT_PROPS).toMatchObject({
      type: 'number',
      inputMode: 'numeric',
      min: 1,
      max: MAX_PRICE_NAIRA,
      step: 1,
    })
  })

  it('uses whole kilogrammes and a whole vehicle year', () => {
    expect(WEIGHT_INPUT_PROPS).toMatchObject({ min: 1, step: 1 })
    expect(YEAR_INPUT_PROPS).toMatchObject({
      min: 1980,
      max: 2100,
      step: 1,
    })
  })
})

describe('normalizeNumberInput', () => {
  it('removes spaces and thousands separators', () => {
    expect(normalizeNumberInput(' 25,000 ')).toBe('25000')
    expect(normalizeNumberInput('1 000')).toBe('1000')
    expect(normalizeNumberInput('999,999')).toBe('999999')
  })
})

describe('parseNumberInRange', () => {
  it('accepts whole naira that a person would type', () => {
    for (const value of [1000, 25000, 150000, 999999]) {
      expect(parseNumberInRange(String(value), price)).toEqual({
        ok: true,
        value,
      })
    }
  })

  it('accepts spaces and commas in a pasted value', () => {
    expect(parseNumberInRange('25,000', price)).toEqual({
      ok: true,
      value: 25000,
    })
    expect(parseNumberInRange('1 000', price)).toEqual({
      ok: true,
      value: 1000,
    })
  })

  it('accepts the range bounds', () => {
    expect(parseNumberInRange('1', price)).toEqual({ ok: true, value: 1 })
    expect(parseNumberInRange(String(MAX_PRICE_NAIRA), price)).toEqual({
      ok: true,
      value: MAX_PRICE_NAIRA,
    })
  })

  it('refuses zero, a negative, a decimal, letters and a value above the cap', () => {
    for (const value of ['0', '-1', '1.5', 'abc', String(MAX_PRICE_NAIRA + 1)]) {
      expect(parseNumberInRange(value, price)).toMatchObject({
        ok: false,
        error: expect.any(String),
      })
    }
  })

  it('gives a clear error for a pasted value that is not a number', () => {
    expect(parseNumberInRange('₦25,000', price)).toMatchObject({
      ok: false,
      error: expect.stringContaining('must be a number'),
    })
  })

  it('can round a fractional weight or capacity', () => {
    expect(
      parseNumberInRange('5000.4', { min: 1, max: 60000, label: 'Capacity', round: true }),
    ).toEqual({ ok: true, value: 5000 })
  })
})

describe('parseOptionalNumberInRange', () => {
  it('treats an empty value as null', () => {
    expect(parseOptionalNumberInRange('  ', price)).toEqual({
      ok: true,
      value: null,
    })
  })

  it('still checks a value that is typed', () => {
    expect(parseOptionalNumberInRange('150,000', price)).toEqual({
      ok: true,
      value: 150000,
    })
    expect(parseOptionalNumberInRange('0', price)).toMatchObject({ ok: false })
  })
})
