// Pure validation of the truck fields, shared by the add and edit forms and their server actions.

import {
  MAX_CAPACITY_KG,
  MAX_VEHICLE_YEAR,
  MIN_VEHICLE_YEAR,
  parseNumberInRange,
  parseOptionalNumberInRange,
} from '@/lib/forms/number-props'

export const VEHICLE_TYPES = [
  { value: 'pickup', label: 'Pickup' },
  { value: 'box_truck', label: 'Box truck' },
  { value: 'flatbed', label: 'Flatbed' },
  { value: 'tipper', label: 'Tipper' },
  { value: 'refrigerated', label: 'Refrigerated' },
  { value: 'livestock_carrier', label: 'Livestock carrier' },
  { value: 'other', label: 'Other' },
] as const

export type VehicleType = (typeof VEHICLE_TYPES)[number]['value']

export const VEHICLE_TYPE_VALUES: readonly VehicleType[] = VEHICLE_TYPES.map(
  (type) => type.value,
)

export const MAX_TRUCK_CAPACITY_KG = MAX_CAPACITY_KG
export const MIN_TRUCK_YEAR = MIN_VEHICLE_YEAR
export const MAX_TRUCK_YEAR = MAX_VEHICLE_YEAR
export const MIN_TRUCK_PLATE_LENGTH = 5
export const MAX_TRUCK_PLATE_LENGTH = 12

export type TruckFields = {
  plate_number: string
  capacity_kg: number
  vehicle_type: VehicleType | null
  make_model: string
  year: number | null
  load_type_ids: string[]
}

export type TruckFieldErrors = Partial<
  Record<
    'plate_number' | 'capacity_kg' | 'vehicle_type' | 'make_model' | 'year' | 'load_type_ids',
    string
  >
>

export type TruckValidation =
  | { ok: true; value: TruckFields }
  | { ok: false; errors: TruckFieldErrors }

export type TruckInput = {
  plate_number: string
  capacity_kg: string | number
  vehicle_type?: string | null
  make_model?: string | null
  year?: string | number | null
  load_type_ids: string[]
}

export function isVehicleType(value: string): value is VehicleType {
  return (VEHICLE_TYPE_VALUES as readonly string[]).includes(value)
}

// The plate number is stored trimmed and in capitals: 5 to 12 letters, digits,
// spaces or dashes.
export function normalizePlate(value: string): string {
  return value.trim().toUpperCase()
}

export function isValidPlate(value: string): boolean {
  const plate = normalizePlate(value)

  return (
    plate.length >= MIN_TRUCK_PLATE_LENGTH &&
    plate.length <= MAX_TRUCK_PLATE_LENGTH &&
    /^[A-Z0-9 -]+$/.test(plate)
  )
}

export function validateTruck(input: TruckInput): TruckValidation {
  const errors: TruckFieldErrors = {}

  const plate = normalizePlate(input.plate_number)

  if (!isValidPlate(plate)) {
    errors.plate_number = `Use 5 to ${MAX_TRUCK_PLATE_LENGTH} letters, digits, spaces or dashes.`
  }

  const capacityResult = parseNumberInRange(String(input.capacity_kg), {
    min: 1,
    max: MAX_TRUCK_CAPACITY_KG,
    label: 'Capacity',
    round: true,
  })
  const capacity = capacityResult.ok ? capacityResult.value : 0

  if (!capacityResult.ok) {
    errors.capacity_kg = `${capacityResult.error} It is measured in kg.`
  }

  const vehicleTypeRaw = (input.vehicle_type ?? '').trim()
  let vehicleType: VehicleType | null = null

  if (vehicleTypeRaw !== '') {
    if (isVehicleType(vehicleTypeRaw)) {
      vehicleType = vehicleTypeRaw
    } else {
      errors.vehicle_type = 'Choose a vehicle type from the list.'
    }
  }

  const makeModel = (input.make_model ?? '').trim()

  const yearRaw =
    input.year === null || input.year === undefined
      ? ''
      : String(input.year).trim()
  const yearResult = parseOptionalNumberInRange(yearRaw, {
    min: MIN_TRUCK_YEAR,
    max: MAX_TRUCK_YEAR,
    label: 'The year',
  })
  const year = yearResult.ok ? yearResult.value : null

  if (!yearResult.ok) {
    errors.year = yearResult.error
  }

  const loadTypeIds = Array.from(
    new Set(input.load_type_ids.map((id) => id.trim()).filter(Boolean)),
  )

  if (loadTypeIds.length === 0) {
    errors.load_type_ids = 'Choose at least one load type the truck can carry.'
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: {
      plate_number: plate,
      capacity_kg: capacity,
      vehicle_type: vehicleType,
      make_model: makeModel,
      year,
      load_type_ids: loadTypeIds,
    },
  }
}
