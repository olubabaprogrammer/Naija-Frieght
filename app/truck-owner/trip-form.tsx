// Client form for posting a trip: pick a truck, a route and a departure time.

'use client'

import { useActionState, useEffect, useRef } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { postTrip } from '@/lib/actions/trips'
import { PendingSubmitButton } from '@/app/components/pending-submit-button'
import { MONEY_INPUT_PROPS } from '@/lib/forms/number-props'
import { formatNumber } from '@/lib/format'
import type { Truck } from '@/lib/queries/trucks'
import { StateSelect } from '@/app/components/state-select'
import { StateMultiSelect } from '@/app/components/state-multi-select'

const initialState: ActionState = { error: null }

export function TripForm({ trucks }: { trucks: Truck[] }) {
  const [state, formAction, pending] = useActionState(postTrip, initialState)
  const submitLock = useRef(false)

  useEffect(() => {
    if (!pending) submitLock.current = false
  }, [pending])

  // The ref is synchronous, so a second click is ignored even before React
  // has rendered the disabled button.
  function guardSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (submitLock.current) {
      event.preventDefault()
      return
    }

    submitLock.current = true
  }

  return (
    <form action={formAction} className="form" onSubmit={guardSubmit}>
      {state.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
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
          {...MONEY_INPUT_PROPS}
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

      <PendingSubmitButton idleLabel="Post trip" />
    </form>
  )
}
