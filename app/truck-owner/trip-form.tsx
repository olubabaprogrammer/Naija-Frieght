// Client form for posting a trip: pick a truck, a route and a departure time.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { postTrip } from '@/lib/actions/trips'
import { formatNumber } from '@/lib/format'
import type { Truck } from '@/lib/queries/trucks'
import { StateSelect } from '@/app/components/state-select'
import { StateMultiSelect } from '@/app/components/state-multi-select'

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

      <div className="field">
        <label htmlFor="full_truck_price">Full-truck price (₦) — optional</label>
        <input
          id="full_truck_price"
          name="full_truck_price"
          type="number"
          min={1}
          step={100}
          placeholder="150000"
        />
        <p className="meta">
          The price of the whole route with a full truck: every load then pays
          its share of it, its weight out of the capacity times the part of the
          route it travels. Leave it empty and you agree the price by hand.
        </p>
      </div>

      <StateMultiSelect
        id="trip_via_states"
        name="via_states"
        label="States passed through"
      />

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Posting trip...' : 'Post trip'}
      </button>
    </form>
  )
}
