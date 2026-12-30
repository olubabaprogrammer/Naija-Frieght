// Unit tests for the dates the app shows.

import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime } from './format'

describe('dates', () => {
  it('shows Nigerian time, one hour ahead of UTC', () => {
    expect(formatDateTime('2026-12-30T23:30:00Z')).toMatch(/31.*2026.*00:30/)
    expect(formatDate('2026-12-30T23:30:00Z')).toMatch(/31.*2026/)
  })
})
