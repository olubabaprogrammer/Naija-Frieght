import { describe, expect, it } from 'vitest'
import { parseDateTimeInput, parseDeadlineInput } from './helpers'

describe('parseDateTimeInput', () => {
  it('reads a datetime-local value as Nigeria time (UTC+1) on any server', () => {
    expect(parseDateTimeInput('2026-12-01T10:30')?.toISOString()).toBe(
      '2026-12-01T09:30:00.000Z',
    )
    expect(parseDateTimeInput('2026-12-01T10:30:45')?.toISOString()).toBe(
      '2026-12-01T09:30:45.000Z',
    )
  })

  it('accepts a value that already carries an offset', () => {
    expect(parseDateTimeInput('2026-12-01T10:30:00Z')?.toISOString()).toBe(
      '2026-12-01T10:30:00.000Z',
    )
  })

  it('refuses an impossible day or time', () => {
    expect(parseDateTimeInput('2026-02-30T10:00')).toBeNull()
    expect(parseDateTimeInput('2026-12-01T25:00')).toBeNull()
    expect(parseDateTimeInput('')).toBeNull()
  })
})

describe('parseDeadlineInput', () => {
  it('runs a date-only deadline to the end of the day in Nigeria', () => {
    expect(parseDeadlineInput('2026-12-01')?.toISOString()).toBe(
      '2026-12-01T22:59:59.999Z',
    )
  })

  it('refuses an impossible date', () => {
    expect(parseDeadlineInput('2026-02-30')).toBeNull()
    expect(parseDeadlineInput('not a date')).toBeNull()
  })
})
