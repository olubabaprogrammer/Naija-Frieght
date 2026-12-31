// Server actions for truck owners: adding a truck, saving the details of one
// truck through the database function and deleting a truck.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { requireProfile } from '@/lib/dashboard'
import { createClient } from '@/lib/supabase/server'
import { validateTruck } from '@/lib/trucks/validate'

function readTruckInput(formData: FormData) {
  return {
    plate_number: String(formData.get('plate_number') ?? ''),
    capacity_kg: String(formData.get('capacity_kg') ?? ''),
    vehicle_type: String(formData.get('vehicle_type') ?? ''),
    make_model: String(formData.get('make_model') ?? ''),
    year: String(formData.get('year') ?? ''),
    load_type_ids: formData
      .getAll('load_type_ids')
      .map((value) => String(value).trim())
      .filter(Boolean),
  }
}

async function knownLoadTypesExist(loadTypeIds: string[]): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('load_types')
    .select('id')
    .in('id', loadTypeIds)

  if (error) return false

  return (data ?? []).length === loadTypeIds.length
}

export async function addTruck(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('truck_owner')
  const supabase = await createClient()

  const validation = validateTruck(readTruckInput(formData))

  if (!validation.ok) {
    return {
      error: 'Please fix the fields below.',
      fieldErrors: validation.errors as Record<string, string>,
    }
  }

  const value = validation.value

  if (!(await knownLoadTypesExist(value.load_type_ids))) {
    return { error: 'One of the selected load types does not exist.' }
  }

  const { data: truck, error: truckError } = await supabase
    .from('trucks')
    .insert({
      owner_id: user.id,
      plate_number: value.plate_number,
      capacity_kg: value.capacity_kg,
      vehicle_type: value.vehicle_type,
      make_model: value.make_model || null,
      year: value.year,
    })
    .select('id')
    .single()

  if (truckError || !truck) {
    if (truckError?.code === '23505') {
      return {
        error: 'You already added a truck with this plate number.',
      }
    }

    return {
      error: truckError
        ? databaseErrorMessage(truckError, {
            table: 'trucks',
            action: 'insert',
          })
        : 'The truck could not be saved.',
    }
  }

  const { error: linkError } = await supabase
    .from('truck_load_types')
    .insert(
      value.load_type_ids.map((loadTypeId) => ({
        truck_id: truck.id,
        load_type_id: loadTypeId,
      })),
    )

  if (linkError) {
    await supabase.from('trucks').delete().eq('id', truck.id)
    return {
      error: `The truck was not saved because its load types were rejected by the database. ${databaseErrorMessage(linkError, {
        table: 'truck_load_types',
        action: 'insert',
      })}`,
    }
  }

  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/trucks')

  return { error: null, message: `${value.plate_number} added to your fleet.` }
}

export async function saveTruckDetails(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('truck_owner')

  const truckId = String(formData.get('truck_id') ?? '').trim()

  if (!truckId) {
    return { error: 'No truck was selected.' }
  }

  const validation = validateTruck(readTruckInput(formData))

  if (!validation.ok) {
    return {
      error: 'Please fix the fields below.',
      fieldErrors: validation.errors as Record<string, string>,
    }
  }

  const value = validation.value

  if (!(await knownLoadTypesExist(value.load_type_ids))) {
    return { error: 'One of the selected load types does not exist.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('update_truck_details', {
    p_truck_id: truckId,
    p_plate: value.plate_number,
    p_capacity_kg: value.capacity_kg,
    p_vehicle_type: value.vehicle_type,
    p_make_model: value.make_model || null,
    p_year: value.year,
    p_load_type_ids: value.load_type_ids,
  })

  if (error) {
    if (error.code === '23505') {
      return {
        error: 'You already added a truck with this plate number.',
      }
    }

    // The database function raises the clear reason: a shipment in progress,
    // the booked kilogrammes or a load type that cannot be removed.
    return { error: error.message }
  }

  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/trucks')

  return { error: null, message: `${value.plate_number} was saved.` }
}

export async function deleteTruck(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('truck_owner')
  const truckId = String(formData.get('truck_id') ?? '').trim()

  if (!truckId) {
    return { error: 'No truck was selected.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_truck', {
    p_truck_id: truckId,
  })

  // A payment protects its trip and its truck (015_protect_payments.sql).
  // Older Postgres versions report that as 23503, newer ones as 23001.
  if (error?.code === '23503' || error?.code === '23001') {
    return {
      error:
        'This truck has trips with payments, so it cannot be deleted. The payment records have to be kept.',
    }
  }

  if (error) {
    // The database function explains why the truck cannot be deleted.
    return { error: error.message }
  }

  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/trucks')

  return { error: null, message: 'Truck deleted.' }
}
