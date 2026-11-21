// Server actions for farmers: posting a load and cancelling one of their loads.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import {
  databaseErrorMessage,
  isNigerianState,
  parseDeadlineInput,
  parsePositiveNumber,
} from '@/lib/actions/helpers'
import { requireProfile } from '@/lib/dashboard'
import { createClient } from '@/lib/supabase/server'

export async function postLoad(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('farmer')
  const supabase = await createClient()

  const loadTypeId = String(formData.get('load_type_id') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const weight = parsePositiveNumber(String(formData.get('weight_kg') ?? ''))
  const origin = String(formData.get('origin') ?? '').trim()
  const destination = String(formData.get('destination') ?? '').trim()
  const deadline = parseDeadlineInput(String(formData.get('deadline') ?? ''))

  if (!loadTypeId) {
    return { error: 'Choose the type of load you want to transport.' }
  }

  if (weight === null) {
    return { error: 'The weight must be a positive number of kilograms.' }
  }

  if (!isNigerianState(origin)) {
    return { error: 'Choose a valid origin state.' }
  }

  if (!isNigerianState(destination)) {
    return { error: 'Choose a valid destination state.' }
  }

  if (origin === destination) {
    return { error: 'The origin and destination must be different.' }
  }

  if (!deadline) {
    return { error: 'Enter a valid deadline.' }
  }

  if (deadline.getTime() <= Date.now()) {
    return { error: 'The deadline must be in the future.' }
  }

  const { data: loadTypes, error: typesError } = await supabase
    .from('load_types')
    .select('id')
    .eq('id', loadTypeId)

  if (typesError) {
    return {
      error: databaseErrorMessage(typesError, {
        table: 'load_types',
        action: 'read',
      }),
    }
  }

  if ((loadTypes ?? []).length === 0) {
    return { error: 'That load type does not exist.' }
  }

  const { error } = await supabase.from('loads').insert({
    farmer_id: user.id,
    load_type_id: loadTypeId,
    description: description || null,
    weight_kg: Math.round(weight),
    origin,
    destination,
    deadline: deadline.toISOString(),
    status: 'open',
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'insert',
      }),
    }
  }

  revalidatePath('/farmer')
  revalidatePath('/farmer/loads')

  return {
    error: null,
    message: `Load from ${origin} to ${destination} posted.`,
  }
}

export async function cancelLoad(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('farmer')
  const loadId = String(formData.get('load_id') ?? '').trim()

  if (!loadId) {
    return { error: 'No load was selected.' }
  }

  const supabase = await createClient()
  const { data: loads, error: lookupError } = await supabase
    .from('loads')
    .select('id')
    .eq('id', loadId)
    .eq('farmer_id', user.id)

  if (lookupError) {
    return {
      error: databaseErrorMessage(lookupError, {
        table: 'loads',
        action: 'read',
      }),
    }
  }

  if ((loads ?? []).length === 0) {
    return { error: 'That load was not found.' }
  }

  const { error } = await supabase
    .from('loads')
    .update({ status: 'cancelled' })
    .eq('id', loadId)

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'update',
      }),
    }
  }

  revalidatePath('/farmer')
  revalidatePath('/farmer/loads')
  revalidatePath(`/farmer/loads/${loadId}`)

  return { error: null, message: 'Load cancelled.' }
}
