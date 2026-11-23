// Shared props and parsing for every price, weight, capacity and year input, so
// the browser and the server agree on the same limits.

export const MIN_PRICE_NAIRA = 1
export const MAX_PRICE_NAIRA = 1_000_000_000
export const MIN_WEIGHT_KG = 1
export const MAX_WEIGHT_KG = 1_000_000
export const MIN_CAPACITY_KG = 1
export const MAX_CAPACITY_KG = 60_000
export const MIN_VEHICLE_YEAR = 1980
export const MAX_VEHICLE_YEAR = 2100

// Whole naira: min and step both start at 1, so every integer is valid.
export const MONEY_INPUT_PROPS = {
  type: 'number',
  inputMode: 'numeric',
  min: MIN_PRICE_NAIRA,
  max: MAX_PRICE_NAIRA,
  step: 1,
} as const

export const WEIGHT_INPUT_PROPS = {
  type: 'number',
  inputMode: 'numeric',
  min: MIN_WEIGHT_KG,
  max: MAX_WEIGHT_KG,
  step: 1,
} as const

export const CAPACITY_INPUT_PROPS = {
  type: 'number',
  inputMode: 'numeric',
  min: MIN_CAPACITY_KG,
  max: MAX_CAPACITY_KG,
  step: 1,
} as const

export const YEAR_INPUT_PROPS = {
  type: 'number',
  inputMode: 'numeric',
  min: MIN_VEHICLE_YEAR,
  max: MAX_VEHICLE_YEAR,
  step: 1,
} as const

export type NumberRange = {
  min: number
  max: number
  // Shown at the start of an error, for example "The price".
  label: string
  // Round a fractional value instead of refusing it, for a value that is
  // stored as a whole number anyway (the weight and the capacity).
  round?: boolean
}

export type NumberParseResult =
  | { ok: true; value: number }
  | { ok: false; error: string }

// A pasted value may carry thousands separators: "25,000" and "25 000" are
// read as 25000. Anything else is left for the number check to explain.
export function normalizeNumberInput(raw: string): string {
  return raw.trim().replace(/[\s,]/g, '')
}

export function parseNumberInRange(
  raw: string,
  range: NumberRange,
): NumberParseResult {
  const cleaned = normalizeNumberInput(raw)

  if (cleaned === '') {
    return { ok: false, error: `${range.label} is required.` }
  }

  const parsed = Number(cleaned)

  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      error: `${range.label} must be a number, for example 25000.`,
    }
  }

  const value = range.round ? Math.round(parsed) : parsed

  if (!Number.isInteger(value)) {
    return { ok: false, error: `${range.label} must be a whole number.` }
  }

  if (value < range.min || value > range.max) {
    return {
      ok: false,
      error: `${range.label} must be a whole number between ${range.min.toLocaleString('en-NG')} and ${range.max.toLocaleString('en-NG')}.`,
    }
  }

  return { ok: true, value }
}

// An optional field: an empty value is null, anything else follows the range.
export function parseOptionalNumberInRange(
  raw: string,
  range: NumberRange,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (normalizeNumberInput(raw) === '') {
    return { ok: true, value: null }
  }

  return parseNumberInRange(raw, range)
}
