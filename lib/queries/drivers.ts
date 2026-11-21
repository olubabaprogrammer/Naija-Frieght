// Reads the driver of a trip: the name, phone, photo and short description a
// farmer sees before booking and on the shipment page.

import type { TripDriver } from '@/lib/matching/engine'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { avatarPublicUrl } from '@/lib/avatar/path'
import { createClient } from '@/lib/supabase/server'

type DriverRow = {
  driver_id: string
  driver_name: string | null
  driver_phone: string | null
  driver_avatar_path: string | null
  driver_bio: string | null
  truck_plate: string
}

export async function getTripDriver(tripId: string): Promise<{
  data: TripDriver | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_trip_driver', {
    p_trip_id: tripId,
  })

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  const row = ((data ?? []) as DriverRow[])[0]

  if (!row) {
    return { data: null, error: null }
  }

  return {
    data: {
      id: row.driver_id,
      name: row.driver_name,
      phone: row.driver_phone,
      avatar_url: avatarPublicUrl(row.driver_avatar_path),
      bio: row.driver_bio,
      truck_plate: row.truck_plate,
    },
    error: null,
  }
}
