// Pure helpers for the avatar storage path, the public URL and the initials
// fallback. No database and no browser APIs, so they can be unit tested.

import { AVATAR_BUCKET } from './constants'

export type AvatarExtension = 'jpg' | 'png' | 'webp'

// The extension of an allowed image type. The caller validates the type first.
export function avatarExtensionForType(mimeType: string): AvatarExtension {
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  return 'jpg'
}

// The object path inside the bucket: <userId>/avatar-<timestamp>.<ext>.
// The user id is a UUID and is kept exactly as it is, because the storage
// policy checks that the first folder is auth.uid()::text.
export function buildAvatarPath(
  userId: string,
  extension: AvatarExtension,
  timestamp: number = Date.now(),
): string {
  const safeExtension = /^(jpg|png|webp)$/.test(extension) ? extension : 'jpg'

  return `${userId}/avatar-${timestamp}.${safeExtension}`
}

// The public URL of a saved path. An absolute URL is returned unchanged, so a
// value saved by an older version still shows.
export function avatarPublicUrl(
  path: string | null | undefined,
  baseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  if (!baseUrl) return null

  const cleanBase = baseUrl.replace(/\/+$/, '')
  const cleanPath = path.replace(/^\/+/, '')

  return `${cleanBase}/storage/v1/object/public/${AVATAR_BUCKET}/${cleanPath}`
}

// The first letters of a name, for the circle shown when there is no photo.
export function initials(name: string | null | undefined): string {
  if (!name) return '?'

  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) return '?'

  const letters = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  return letters || '?'
}
