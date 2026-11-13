// Server actions for truck owners: adding a truck with its load types and deleting a truck.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import {
  databaseErrorMessage,
  parsePositiveNumber,
} from '@/lib/actions/helpers'
import { requireProfile } from '@/lib/dashboard'
import { createClient } from '@/lib/supabase/server'

export async function addTruck(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('truck_owner')
  const supabase = await createClient()

  const plateNumber = String(formData.get('plate_number') ?? '').trim().toUpperCase()
  const capacity = parsePositiveNumber(String(formData.get('capacity_kg') ?? ''))
  const loadTypeIds = formData
    .getAll('load_type_ids')
    .map((value) => String(value).trim())
    .filter(Boolean)

  if (!plateNumber) {
    return { error: 'Enter the plate number of the truck.' }
  }

  if (plateNumber.length > 20) {
    return { error: 'The plate number must be 20 characters or fewer.' }
  }

  if (capacity === null) {
    return { error: 'Capacity must be a positive number of kilograms.' }
  }

  if (loadTypeIds.length === 0) {
    return { error: 'Choose at least one load type the truck can carry.' }
  }

  const { data: knownTypes, error: typesError } = await supabase
    .from('load_types')
    .select('id')
    .in('id', loadTypeIds)

  if (typesError) {
    return {
      error: databaseErrorMessage(typesError, {
        table: 'load_types',
        action: 'read',
      }),
    }
  }

  if ((knownTypes ?? []).length !== loadTypeIds.length) {
    return { error: 'One of the selected load types does not exist.' }
  }

  const { data: truck, error: truckError } = await supabase
    .from('trucks')
    .insert({
      owner_id: user.id,
      plate_number: plateNumber,
      capacity_kg: Math.round(capacity),
    })
    .select('id')
    .single()

  if (truckError || !truck) {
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
      loadTypeIds.map((loadTypeId) => ({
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

  return { error: null, message: `${plateNumber} added to your fleet.` }
}

export async function deleteTruck(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('truck_owner')
  const truckId = String(formData.get('truck_id') ?? '').trim()

  if (!truckId) {
    return { error: 'No truck was selected.' }
  }

  const supabase = await createClient()
  const { data: trucks, error: lookupError } = await supabase
    .from('trucks')
    .select('id')
    .eq('id', truckId)
    .eq('owner_id', user.id)

  if (lookupError) {
    return {
      error: databaseErrorMessage(lookupError, {
        table: 'trucks',
        action: 'read',
      }),
    }
  }

  if ((trucks ?? []).length === 0) {
    return { error: 'That truck was not found in your fleet.' }
  }

  const { error } = await supabase
    .from('trucks')
    .delete()
    .eq('id', truckId)
    .eq('owner_id', user.id)

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'trucks',
        action: 'delete',
      }),
    }
  }

  revalidatePath('/truck-owner')

  return { error: null, message: 'Truck deleted.' }
}
