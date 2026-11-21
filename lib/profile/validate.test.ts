// Unit tests for the profile field validation.

import { describe, expect, it } from 'vitest'
import {
  MAX_PROFILE_BIO_LENGTH,
  MAX_BUSINESS_NAME_LENGTH,
  phoneDigitCount,
  validateProfile,
} from './validate'

const valid = {
  full_name: 'Amaka Okafor',
  phone: '+234 803 123 4567',
  bio: 'Grows tomatoes in Kaduna.',
  business_name: 'Amaka Farms',
  home_state: 'Kaduna',
}

describe('validateProfile', () => {
  it('accepts a valid profile and trims the text fields', () => {
    expect(
      validateProfile({
        full_name: '  Amaka Okafor  ',
        phone: ' 08031234567 ',
        bio: ' Grows tomatoes. ',
        business_name: ' Amaka Farms ',
        home_state: 'Kaduna',
      }),
    ).toEqual({
      ok: true,
      value: {
        full_name: 'Amaka Okafor',
        phone: '08031234567',
        bio: 'Grows tomatoes.',
        business_name: 'Amaka Farms',
        home_state: 'Kaduna',
      },
    })
  })

  it('treats an empty home state and business name as null / empty', () => {
    expect(
      validateProfile({ ...valid, business_name: '', home_state: '' }),
    ).toEqual({
      ok: true,
      value: {
        full_name: 'Amaka Okafor',
        phone: '+234 803 123 4567',
        bio: 'Grows tomatoes in Kaduna.',
        business_name: '',
        home_state: null,
      },
    })
  })

  it('rejects a name shorter than 2 or longer than 60 characters', () => {
    expect(validateProfile({ ...valid, full_name: 'A' })).toMatchObject({
      ok: false,
      errors: { full_name: expect.any(String) },
    })

    expect(validateProfile({ ...valid, full_name: 'a'.repeat(61) })).toMatchObject({
      ok: false,
      errors: { full_name: expect.any(String) },
    })
  })

  it('rejects a phone with letters or the wrong number of digits', () => {
    for (const phone of ['0803 CALL ME', '12345', '+234' + '1'.repeat(13)]) {
      expect(validateProfile({ ...valid, phone })).toMatchObject({
        ok: false,
        errors: { phone: expect.any(String) },
      })
    }
  })

  it('accepts a phone with spaces, dashes and a plus', () => {
    expect(phoneDigitCount('+234-803-123-4567')).toBe(13)
    expect(validateProfile({ ...valid, phone: '+234-803-123-4567' }).ok).toBe(true)
  })

  it('rejects a bio that is too long', () => {
    expect(
      validateProfile({ ...valid, bio: 'a'.repeat(MAX_PROFILE_BIO_LENGTH + 1) }),
    ).toMatchObject({ ok: false, errors: { bio: expect.any(String) } })
  })

  it('accepts a bio exactly at the limit', () => {
    expect(
      validateProfile({ ...valid, bio: 'a'.repeat(MAX_PROFILE_BIO_LENGTH) }).ok,
    ).toBe(true)
  })

  it('rejects a business name that is too long', () => {
    expect(
      validateProfile({
        ...valid,
        business_name: 'a'.repeat(MAX_BUSINESS_NAME_LENGTH + 1),
      }),
    ).toMatchObject({ ok: false, errors: { business_name: expect.any(String) } })
  })

  it('rejects a home state that is not in the list', () => {
    expect(validateProfile({ ...valid, home_state: 'Atlantis' })).toMatchObject({
      ok: false,
      errors: { home_state: expect.any(String) },
    })
  })
})
