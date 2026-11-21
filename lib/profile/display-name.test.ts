// Unit tests for the display name helper.

import { describe, expect, it } from 'vitest'
import { displayName } from './display-name'

describe('displayName', () => {
  it('returns a normal full name', () => {
    expect(displayName('Amaka Farmer', 'amaka@example.com', 'farmer')).toBe(
      'Amaka Farmer',
    )
  })

  it('trims the name and collapses extra spaces', () => {
    expect(
      displayName('  Amaka   Farmer  ', 'amaka@example.com', 'farmer'),
    ).toBe('Amaka Farmer')
  })

  it('falls back to the part of the email before the @ for an empty name', () => {
    expect(displayName('   ', 'amaka@example.com', 'farmer')).toBe('amaka')
  })

  it('falls back when the name is only the role label', () => {
    expect(displayName('Farmer', 'amaka@example.com', 'farmer')).toBe('amaka')
    expect(
      displayName('Truck owner', 'bayo@example.com', 'truck_owner'),
    ).toBe('bayo')
    expect(
      displayName('truck_owner', 'bayo@example.com', 'truck_owner'),
    ).toBe('bayo')
  })

  it('falls back for a null name', () => {
    expect(displayName(null, 'amaka@example.com', 'farmer')).toBe('amaka')
  })

  it('falls back to "there" when there is no usable name or email', () => {
    expect(displayName(null, null, 'farmer')).toBe('there')
    expect(displayName('', '', 'truck_owner')).toBe('there')
    expect(displayName('Farmer', '   ', 'farmer')).toBe('there')
  })
})
