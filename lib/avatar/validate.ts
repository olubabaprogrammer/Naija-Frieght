// Pure validation of an avatar file: the allowed image types and the 2 MB
// limit. Shared by the client form and the server action.

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export const ALLOWED_AVATAR_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export type AllowedAvatarType = (typeof ALLOWED_AVATAR_TYPES)[number]

export type AvatarCandidate = {
  type: string
  size: number
}

export type AvatarValidation =
  | { ok: true }
  | { ok: false; error: string }

export function isAllowedAvatarType(type: string): type is AllowedAvatarType {
  return (ALLOWED_AVATAR_TYPES as readonly string[]).includes(type)
}

export function validateAvatar(file: AvatarCandidate): AvatarValidation {
  if (!isAllowedAvatarType(file.type)) {
    return { ok: false, error: 'Choose a JPEG, PNG or WebP image.' }
  }

  if (file.size <= 0) {
    return { ok: false, error: 'The photo file is empty.' }
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return { ok: false, error: 'The photo must be 2 MB or smaller.' }
  }

  return { ok: true }
}
