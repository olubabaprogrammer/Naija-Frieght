// Client form for adding a truck and choosing the load types it can carry.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { addTruck } from '@/lib/actions/trucks'
import type { LoadType } from '@/lib/queries/load-types'

const initialState: ActionState = { error: null }

export function TruckForm({ loadTypes }: { loadTypes: LoadType[] }) {
  const [state, formAction, pending] = useActionState(addTruck, initialState)

  return (
    <form action={formAction} className="form">
      {state.error ? <div className="alert alert--error">{state.error}</div> : null}
      {state.message ? (
        <div className="alert alert--success">{state.message}</div>
      ) : null}

      <div className="grid-2">
        <div className="field">
          <label htmlFor="plate_number">Plate number</label>
          <input
            id="plate_number"
            name="plate_number"
            type="text"
            placeholder="LAG-482-ABC"
            maxLength={20}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="capacity_kg">Capacity (kg)</label>
          <input
            id="capacity_kg"
            name="capacity_kg"
            type="number"
            min={1}
            step={1}
            placeholder="5000"
            required
          />
        </div>
      </div>

      <fieldset className="fieldset">
        <legend>Load types this truck can carry</legend>
        <div className="checkbox-grid">
          {loadTypes.map((loadType) => {
            const inputId = `load_type_${loadType.id.replace(/[^a-zA-Z0-9_-]/g, '')}`

            return (
              <label className="checkbox-option" key={loadType.id} htmlFor={inputId}>
                <input
                  id={inputId}
                  type="checkbox"
                  name="load_type_ids"
                  value={loadType.id}
                />
                {loadType.name}
              </label>
            )
          })}
        </div>
      </fieldset>

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Adding truck...' : 'Add truck'}
      </button>
    </form>
  )
}
