// Reads the load_types table so the forms can offer the load types that exist.

import { createClient } from '@/lib/supabase/server'
import { databaseErrorMessage } from '@/lib/actions/helpers'

export type LoadType = {
  id: string
  name: string
}

export async function getLoadTypes(): Promise<{
  data: LoadType[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('load_types')
    .select('id, name')
    .order('name')

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'load_types',
        action: 'read',
      }),
    }
  }

  return { data: (data ?? []) as LoadType[], error: null }
}
