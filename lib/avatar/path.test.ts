// Unit tests for the avatar path and initials helpers.

import { describe, expect, it } from 'vitest'
import {
  avatarExtensionForType,
  avatarPublicUrl,
  buildAvatarPath,
  initials,
} from './path'

describe('avatarExtensionForType', () => {
  it('maps the allowed image types', () => {
    expect(avatarExtensionForType('image/jpeg')).toBe('jpg')
    expect(avatarExtensionForType('image/png')).toBe('png')
    expect(avatarExtensionForType('image/webp')).toBe('webp')
  })

  it('falls back to jpg for an unknown type', () => {
    expect(avatarExtensionForType('image/gif')).toBe('jpg')
  })
})

describe('buildAvatarPath', () => {
  it('puts the file in the user folder with the timestamp and extension', () => {
    expect(buildAvatarPath('user-123', 'png', 1700000000000)).toBe(
      'user-123/avatar-1700000000000.png',
    )
  })

  it('keeps a UUID exactly as it is, because the storage policy checks it', () => {
    const id = '5f0c1a2e-1111-2222-3333-444455556666'
    expect(buildAvatarPath(id, 'webp', 42)).toBe(
      `${id}/avatar-42.webp`,
    )
  })

  it('never writes an extension that is not allowed', () => {
    expect(buildAvatarPath('user-1', 'gif' as 'jpg', 1)).toBe(
      'user-1/avatar-1.jpg',
    )
  })
})

describe('avatarPublicUrl', () => {
  it('builds the public bucket URL from a saved path', () => {
    expect(
      avatarPublicUrl(
        'user-123/avatar-1.png',
        'https://example.supabase.co',
      ),
    ).toBe(
      'https://example.supabase.co/storage/v1/object/public/avatars/user-123/avatar-1.png',
    )
  })

  it('trims a trailing slash from the base URL and a leading slash from the path', () => {
    expect(
      avatarPublicUrl('/user-1/avatar-2.jpg', 'https://example.supabase.co/'),
    ).toBe(
      'https://example.supabase.co/storage/v1/object/public/avatars/user-1/avatar-2.jpg',
    )
  })

  it('returns null when there is no path or no project URL', () => {
    expect(avatarPublicUrl(null, 'https://example.supabase.co')).toBeNull()
    expect(avatarPublicUrl('user-1/avatar-1.png', '')).toBeNull()
  })

  it('returns an absolute URL unchanged, for an older saved value', () => {
    const url = 'https://example.supabase.co/storage/v1/object/public/avatars/a.png'
    expect(avatarPublicUrl(url, 'https://other.supabase.co')).toBe(url)
  })
})

describe('initials', () => {
  it('uses the first letter of the first two words', () => {
    expect(initials('Aisha Bello')).toBe('AB')
  })

  it('uses one letter for a single name', () => {
    expect(initials('Musa')).toBe('M')
  })

  it('ignores extra spaces and empty parts', () => {
    expect(initials('  Aisha   Bello  ')).toBe('AB')
  })

  it('returns a question mark when there is no name', () => {
    expect(initials(null)).toBe('?')
    expect(initials('')).toBe('?')
    expect(initials('   ')).toBe('?')
  })
})
