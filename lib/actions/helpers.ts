// Shared helpers for the freight server actions: input validation and database error messages.

import { NIGERIAN_STATES, type NigerianState } from '@/lib/constants'

export function isNigerianState(value: string): boolean {
  return NIGERIAN_STATES.includes(value as NigerianState)
}

// The app serves Nigerian freight, so a value typed into a date or a
// datetime-local input is a Nigeria wall-clock time (WAT, UTC+1). Reading it
// with the server's own timezone would move the trip by an hour when the
// server runs in UTC, so the offset is written out explicitly.
const NIGERIA_OFFSET = '+01:00'

function isCalendarDay(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day))

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function parseDateTimeInput(raw: string): Date | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const local = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    trimmed,
  )

  if (!local) {
    // A value that already carries an offset is still accepted.
    const date = new Date(trimmed)
    return Number.isNaN(date.getTime()) ? null : date
  }

  const [, year, month, day, hour, minute, second] = local
  const yearNumber = Number(year)
  const monthNumber = Number(month)
  const dayNumber = Number(day)
  const hourNumber = Number(hour)
  const minuteNumber = Number(minute)
  const secondNumber = Number(second ?? '0')

  if (
    !isCalendarDay(yearNumber, monthNumber, dayNumber) ||
    hourNumber > 23 ||
    minuteNumber > 59 ||
    secondNumber > 59
  ) {
    return null
  }

  const date = new Date(
    `${year}-${month}-${day}T${hour}:${minute}:${second ?? '00'}${NIGERIA_OFFSET}`,
  )

  return Number.isNaN(date.getTime()) ? null : date
}

export function parseDeadlineInput(raw: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
  if (!match) return null

  const [, year, month, day] = match
  const yearNumber = Number(year)
  const monthNumber = Number(month)
  const dayNumber = Number(day)

  if (!isCalendarDay(yearNumber, monthNumber, dayNumber)) return null

  // A date input carries no time, so the deadline runs to the end of that day
  // in Nigeria.
  const date = new Date(
    `${year}-${month}-${day}T23:59:59.999${NIGERIA_OFFSET}`,
  )

  return Number.isNaN(date.getTime()) ? null : date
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
