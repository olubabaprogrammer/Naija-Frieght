// Server actions for farmers: posting a load and cancelling one of their loads.

'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/auth/types'
import {
  databaseErrorMessage,
  isNigerianState,
  parseDeadlineInput,
} from '@/lib/actions/helpers'
import {
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  parseNumberInRange,
} from '@/lib/forms/number-props'
import { requireProfile } from '@/lib/dashboard'
import { createClient } from '@/lib/supabase/server'

function revalidateMarketplace() {
  revalidatePath('/marketplace')
  revalidatePath('/marketplace/trucks')
  revalidatePath('/marketplace/loads')
}

export async function postLoad(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('farmer')
  const supabase = await createClient()

  const loadTypeId = String(formData.get('load_type_id') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const weightResult = parseNumberInRange(
    String(formData.get('weight_kg') ?? ''),
    {
      min: MIN_WEIGHT_KG,
      max: MAX_WEIGHT_KG,
      label: 'The weight',
      round: true,
    },
  )
  const origin = String(formData.get('origin') ?? '').trim()
  const destination = String(formData.get('destination') ?? '').trim()
  const deadline = parseDeadlineInput(String(formData.get('deadline') ?? ''))

  if (!loadTypeId) {
    return { error: 'Choose the type of load you want to transport.' }
  }

  if (!weightResult.ok) {
    return { error: `${weightResult.error} It is measured in kg.` }
  }

  const weight = weightResult.value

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
    weight_kg: weight,
    origin,
    destination,
    deadline: deadline.toISOString(),
    status: 'open',
  })

  if (error) {
    if (error.code === '23505') {
      return { error: 'You already posted this load.' }
    }

    return {
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'insert',
      }),
    }
  }

  revalidatePath('/farmer')
  revalidatePath('/farmer/loads')
  revalidateMarketplace()

  // Redirect after a successful post, so a refresh cannot submit it again.
  redirect('/farmer/loads')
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
  revalidateMarketplace()

  return { error: null, message: 'Load cancelled.' }
}
