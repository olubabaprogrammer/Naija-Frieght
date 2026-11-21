// Unit tests for the truck field validation.

import { describe, expect, it } from 'vitest'
import {
  MAX_TRUCK_CAPACITY_KG,
  isValidPlate,
  normalizePlate,
  validateTruck,
} from './validate'

const valid = {
  plate_number: 'LAG-482-ABC',
  capacity_kg: '5000',
  vehicle_type: 'box_truck',
  make_model: 'Mitsubishi Fuso',
  year: '2018',
  load_type_ids: ['fresh_produce', 'dry_grains'],
}

describe('validateTruck', () => {
  it('accepts a valid truck and trims the plate', () => {
    expect(
      validateTruck({
        ...valid,
        plate_number: '  lag-482-abc ',
        capacity_kg: '5000.4',
        make_model: '  Mitsubishi Fuso ',
      }),
    ).toEqual({
      ok: true,
      value: {
        plate_number: 'LAG-482-ABC',
        capacity_kg: 5000,
        vehicle_type: 'box_truck',
        make_model: 'Mitsubishi Fuso',
        year: 2018,
        load_type_ids: ['fresh_produce', 'dry_grains'],
      },
    })
  })

  it('allows the optional vehicle type, make/model and year to be empty', () => {
    expect(
      validateTruck({
        ...valid,
        vehicle_type: '',
        make_model: '',
        year: '',
      }),
    ).toEqual({
      ok: true,
      value: {
        plate_number: 'LAG-482-ABC',
        capacity_kg: 5000,
        vehicle_type: null,
        make_model: '',
        year: null,
        load_type_ids: ['fresh_produce', 'dry_grains'],
      },
    })
  })

  it('rejects a plate that is too short, too long or has other characters', () => {
    for (const plate of ['ABC', 'ABCDEFGHIJKLM', 'LAG/482', 'LAG_482']) {
      expect(validateTruck({ ...valid, plate_number: plate })).toMatchObject({
        ok: false,
        errors: { plate_number: expect.any(String) },
      })
    }
  })

  it('normalizes and checks the plate format', () => {
    expect(normalizePlate(' lag 482 abc ')).toBe('LAG 482 ABC')
    expect(isValidPlate('LAG 482 ABC')).toBe(true)
    expect(isValidPlate('LAG-482')).toBe(true)
    expect(isValidPlate('ABCDE')).toBe(true)
  })

  it('rejects a capacity that is not positive or above the maximum', () => {
    for (const capacity of ['0', '-1', 'abc', String(MAX_TRUCK_CAPACITY_KG + 1)]) {
      expect(validateTruck({ ...valid, capacity_kg: capacity })).toMatchObject({
        ok: false,
        errors: { capacity_kg: expect.any(String) },
      })
    }
  })

  it('accepts the maximum capacity', () => {
    expect(
      validateTruck({ ...valid, capacity_kg: MAX_TRUCK_CAPACITY_KG }).ok,
    ).toBe(true)
  })

  it('rejects an unknown vehicle type', () => {
    expect(
      validateTruck({ ...valid, vehicle_type: 'spaceship' }),
    ).toMatchObject({ ok: false, errors: { vehicle_type: expect.any(String) } })
  })

  it('rejects a year outside 1980 to 2100 and a non-integer year', () => {
    for (const year of ['1979', '2101', '2018.5']) {
      expect(validateTruck({ ...valid, year })).toMatchObject({
        ok: false,
        errors: { year: expect.any(String) },
      })
    }
  })

  it('accepts the year bounds', () => {
    expect(validateTruck({ ...valid, year: '1980' }).ok).toBe(true)
    expect(validateTruck({ ...valid, year: '2100' }).ok).toBe(true)
  })

  it('requires at least one load type', () => {
    expect(validateTruck({ ...valid, load_type_ids: [] })).toMatchObject({
      ok: false,
      errors: { load_type_ids: expect.any(String) },
    })
  })

  it('removes duplicate and blank load type ids', () => {
    expect(
      validateTruck({
        ...valid,
        load_type_ids: ['fresh_produce', 'fresh_produce', ' '],
      }),
    ).toMatchObject({
      ok: true,
      value: { load_type_ids: ['fresh_produce'] },
    })
  })
})
