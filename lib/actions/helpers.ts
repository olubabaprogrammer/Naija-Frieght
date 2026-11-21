// Shared helpers for the freight server actions: input validation and database error messages.

import { NIGERIAN_STATES, type NigerianState } from '@/lib/constants'

export function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0) return null

  return value
}

export function isNigerianState(value: string): boolean {
  return NIGERIAN_STATES.includes(value as NigerianState)
}

export function parseDateTimeInput(raw: string): Date | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return null

  return date
}

export function parseDeadlineInput(raw: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
  if (!match) return null

  const [, year, month, day] = match
  // A date input carries no time, so the deadline runs to the end of that day.
  const date = new Date(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999)
  if (Number.isNaN(date.getTime())) return null

  return date
}

export type DatabaseError = {
  message: string
  code?: string | null
  details?: string | null
  hint?: string | null
}

export function databaseErrorMessage(
  error: DatabaseError,
  context: { table: string; action: string },
): string {
  const extras = [
    error.code ? `code ${error.code}` : null,
    error.details ? `details: ${error.details}` : null,
    error.hint ? `hint: ${error.hint}` : null,
  ].filter((part): part is string => Boolean(part))

  const message = `Could not ${context.action} ${context.table}: ${error.message}`

  return extras.length > 0 ? `${message} (${extras.join('; ')})` : message
}
