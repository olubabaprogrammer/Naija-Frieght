// Client form for adding a truck and choosing the load types it can carry.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { addTruck } from '@/lib/actions/trucks'
import type { LoadType } from '@/lib/queries/load-types'
import { VEHICLE_TYPES } from '@/lib/trucks/validate'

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
            maxLength={12}
            required
          />
          {state.fieldErrors?.plate_number ? (
            <p className="field-error">{state.fieldErrors.plate_number}</p>
          ) : (
            <p className="meta">5 to 12 letters, digits, spaces or dashes.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor="capacity_kg">Capacity (kg)</label>
          <input
            id="capacity_kg"
            name="capacity_kg"
            type="number"
            min={1}
            max={60000}
            step={1}
            placeholder="5000"
            required
          />
          {state.fieldErrors?.capacity_kg ? (
            <p className="field-error">{state.fieldErrors.capacity_kg}</p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="vehicle_type">Vehicle type</label>
          <select id="vehicle_type" name="vehicle_type" defaultValue="">
            <option value="">Not set</option>
            {VEHICLE_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="make_model">Make and model</label>
          <input
            id="make_model"
            name="make_model"
            type="text"
            placeholder="Mitsubishi Fuso"
          />
        </div>

        <div className="field">
          <label htmlFor="year">Year</label>
          <input
            id="year"
            name="year"
            type="number"
            min={1980}
            max={2100}
            step={1}
            placeholder="2018"
          />
          {state.fieldErrors?.year ? (
            <p className="field-error">{state.fieldErrors.year}</p>
          ) : null}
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
        {state.fieldErrors?.load_type_ids ? (
          <p className="field-error">{state.fieldErrors.load_type_ids}</p>
        ) : null}
      </fieldset>

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Adding truck...' : 'Add truck'}
      </button>
    </form>
  )
}
