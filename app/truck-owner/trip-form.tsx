// Client form for posting a trip: pick a truck, a route and a departure time.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { postTrip } from '@/lib/actions/trips'
import { formatNumber } from '@/lib/format'
import type { Truck } from '@/lib/queries/trucks'
import { StateSelect } from '@/app/components/state-select'

const initialState: ActionState = { error: null }

export function TripForm({ trucks }: { trucks: Truck[] }) {
  const [state, formAction, pending] = useActionState(postTrip, initialState)

  return (
    <form action={formAction} className="form">
      {state.error ? <div className="alert alert--error">{state.error}</div> : null}
      {state.message ? (
        <div className="alert alert--success">{state.message}</div>
      ) : null}

      <div className="field">
        <label htmlFor="truck_id">Truck</label>
        <select id="truck_id" name="truck_id" required defaultValue="">
          <option value="" disabled>
            Select a truck
          </option>
          {trucks.map((truck) => (
            <option key={truck.id} value={truck.id}>
              {truck.plate_number} ({formatNumber(truck.capacity_kg)} kg)
            </option>
          ))}
        </select>
      </div>

      <div className="grid-2">
        <StateSelect id="trip_origin" name="origin" label="Origin" />
        <StateSelect id="trip_destination" name="destination" label="Destination" />
      </div>

      <div className="field">
        <label htmlFor="departs_at">Departure</label>
        <input id="departs_at" name="departs_at" type="datetime-local" required />
      </div>

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Posting trip...' : 'Post trip'}
      </button>
    </form>
  )
}
