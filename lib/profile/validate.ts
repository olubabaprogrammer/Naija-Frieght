// Pure validation of the editable profile fields, shared by the modal and the server action.

import { NIGERIAN_STATES, type NigerianState } from '@/lib/constants'

export const MAX_PROFILE_BIO_LENGTH = 200
export const MAX_BUSINESS_NAME_LENGTH = 80
export const MIN_PROFILE_NAME_LENGTH = 2
export const MAX_PROFILE_NAME_LENGTH = 60

export type ProfileFields = {
  full_name: string
  phone: string
  bio: string
  business_name: string
  home_state: string
}

export type ProfileFieldErrors = Partial<Record<keyof ProfileFields, string>>

export type ProfileValidation =
  | {
      ok: true
      value: Omit<ProfileFields, 'home_state'> & { home_state: string | null }
    }
  | { ok: false; errors: ProfileFieldErrors }

export type ProfileInput = {
  full_name: string
  phone: string
  bio?: string | null
  business_name?: string | null
  home_state?: string | null
}

// Counts only the digits, so "+234 803-123-4567" is a 13 digit number.
export function phoneDigitCount(value: string): number {
  return (value.match(/[0-9]/g) ?? []).length
}

export function isNigerianState(value: string): value is NigerianState {
  return NIGERIAN_STATES.includes(value as NigerianState)
}

export function validateProfile(input: ProfileInput): ProfileValidation {
  const errors: ProfileFieldErrors = {}

  const fullName = input.full_name.trim()
  const phone = input.phone.trim()
  const bio = (input.bio ?? '').trim()
  const businessName = (input.business_name ?? '').trim()
  const homeState = (input.home_state ?? '').trim()

  if (fullName.length < MIN_PROFILE_NAME_LENGTH || fullName.length > MAX_PROFILE_NAME_LENGTH) {
    errors.full_name = `Enter a name between ${MIN_PROFILE_NAME_LENGTH} and ${MAX_PROFILE_NAME_LENGTH} characters.`
  }

  const digits = phoneDigitCount(phone)

  if (!/^[0-9+\- ]+$/.test(phone) || digits < 7 || digits > 15) {
    errors.phone = 'Use only digits, spaces, + and -, with 7 to 15 digits.'
  }

  if (bio.length > MAX_PROFILE_BIO_LENGTH) {
    errors.bio = `The bio must be ${MAX_PROFILE_BIO_LENGTH} characters or fewer.`
  }

  if (businessName.length > MAX_BUSINESS_NAME_LENGTH) {
    errors.business_name = `The business name must be ${MAX_BUSINESS_NAME_LENGTH} characters or fewer.`
  }

  if (homeState !== '' && !isNigerianState(homeState)) {
    errors.home_state = 'Choose a state from the list.'
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: {
      full_name: fullName,
      phone,
      bio,
      business_name: businessName,
      home_state: homeState === '' ? null : homeState,
    },
  }
}
