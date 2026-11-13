// Small helper for reading embedded rows returned by Supabase, which may be a single object or an array.

export function oneOf<T>(value: unknown): T | null {
  if (value === null || value === undefined) return null

  if (Array.isArray(value)) {
    const first = value[0]
    return first === undefined ? null : (first as T)
  }

  return value as T
}
