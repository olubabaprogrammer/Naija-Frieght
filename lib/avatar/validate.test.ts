// Unit tests for the avatar file validation.

import { describe, expect, it } from 'vitest'
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
  isAllowedAvatarType,
  validateAvatar,
} from './validate'

describe('validateAvatar', () => {
  it('accepts the three allowed types under the limit', () => {
    for (const type of ALLOWED_AVATAR_TYPES) {
      expect(validateAvatar({ type, size: 1024 })).toEqual({ ok: true })
    }
  })

  it('accepts a file exactly at the 2 MB limit', () => {
    expect(
      validateAvatar({ type: 'image/jpeg', size: MAX_AVATAR_BYTES }),
    ).toEqual({ ok: true })
  })

  it('rejects a file over the 2 MB limit with a clear message', () => {
    expect(
      validateAvatar({ type: 'image/png', size: MAX_AVATAR_BYTES + 1 }),
    ).toEqual({
      ok: false,
      error: 'The photo must be 2 MB or smaller.',
    })
  })

  it('rejects a type that is not allowed', () => {
    for (const type of ['image/gif', 'image/svg+xml', 'application/pdf', '']) {
      expect(validateAvatar({ type, size: 1024 })).toEqual({
        ok: false,
        error: 'Choose a JPEG, PNG or WebP image.',
      })
    }
  })

  it('rejects an empty file', () => {
    expect(validateAvatar({ type: 'image/jpeg', size: 0 })).toEqual({
      ok: false,
      error: 'The photo file is empty.',
    })
  })
})

describe('isAllowedAvatarType', () => {
  it('is true only for the allowed types', () => {
    expect(isAllowedAvatarType('image/jpeg')).toBe(true)
    expect(isAllowedAvatarType('image/png')).toBe(true)
    expect(isAllowedAvatarType('image/webp')).toBe(true)
    expect(isAllowedAvatarType('image/gif')).toBe(false)
  })
})
