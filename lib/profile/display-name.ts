// Pure helper for the name a signed-in user is shown: their saved name, then
// the part of their e-mail before the @, then a neutral fallback.

export type DisplayNameRole = 'farmer' | 'truck_owner' | null | undefined

// The text an old profile may hold instead of a real name. All the spellings
// the app has ever used for the two roles are covered.
const ROLE_LABELS = new Set([
  'farmer',
  'truck owner',
  'truck_owner',
  'truck-owner',
])

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

function roleLabel(role: DisplayNameRole): string | null {
  if (role === 'farmer') return 'farmer'
  if (role === 'truck_owner') return 'truck owner'

  return null
}

export function displayName(
  fullName: string | null | undefined,
  email: string | null | undefined,
  role?: DisplayNameRole,
): string {
  const name = (fullName ?? '').replace(/\s+/g, ' ').trim()
  const roleLabels = new Set(ROLE_LABELS)
  const label = roleLabel(role)

  if (label) roleLabels.add(label)

  if (name && !roleLabels.has(normalize(name))) {
    return name
  }

  const emailName = (email ?? '').split('@')[0]?.trim() ?? ''

  return emailName || 'there'
}
