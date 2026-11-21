// Reads the signed-in farmer's loads for the farmer dashboard.

import { createClient } from '@/lib/supabase/server'
import { oneOf } from '@/lib/queries/embed'
import { databaseErrorMessage } from '@/lib/actions/helpers'

export type Load = {
  id: string
  load_type_id: string
  load_type_name: string
  description: string | null
  weight_kg: number
  origin: string
  destination: string
  deadline: string | null
  status: string
}

type LoadRow = {
  id: string
  load_type_id: string
  description: string | null
  weight_kg: number
  origin: string
  destination: string
  deadline: string | null
  status: string
  load_types: unknown
}

// Reads one of the signed-in farmer's loads by id.
export async function getFarmerLoad(
  farmerId: string,
  loadId: string,
): Promise<{ data: Load | null; error: string | null }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('loads')
    .select(
      'id, load_type_id, description, weight_kg, origin, destination, deadline, status, load_types(name)',
    )
    .eq('id', loadId)
    .eq('farmer_id', farmerId)
    .maybeSingle()

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'read',
      }),
    }
  }

  if (!data) {
    return { data: null, error: null }
  }

  const row = data as unknown as LoadRow

  return {
    data: {
      id: row.id,
      load_type_id: row.load_type_id,
      load_type_name: oneOf<{ name: string }>(row.load_types)?.name ?? '',
      description: row.description,
      weight_kg: row.weight_kg,
      origin: row.origin,
      destination: row.destination,
      deadline: row.deadline,
      status: row.status,
    },
    error: null,
  }
}

export async function getFarmerLoads(farmerId: string): Promise<{
  data: Load[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('loads')
    .select(
      'id, load_type_id, description, weight_kg, origin, destination, deadline, status, load_types(name)',
    )
    .eq('farmer_id', farmerId)
    .order('id', { ascending: false })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'read',
      }),
    }
  }

  const loads = (data ?? [] as unknown as LoadRow[]).map((row) => ({
    id: row.id,
    load_type_id: row.load_type_id,
    load_type_name: oneOf<{ name: string }>(row.load_types)?.name ?? '',
    description: row.description,
    weight_kg: row.weight_kg,
    origin: row.origin,
    destination: row.destination,
    deadline: row.deadline,
    status: row.status,
  }))

  return { data: loads, error: null }
}
