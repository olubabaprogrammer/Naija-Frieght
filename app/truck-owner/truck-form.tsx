// Client form for adding a truck and choosing the load types it can carry.

'use client'

import { useActionState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { addTruck } from '@/lib/actions/trucks'
import { PendingSubmitButton } from '@/app/components/pending-submit-button'
import {
  CAPACITY_INPUT_PROPS,
  YEAR_INPUT_PROPS,
} from '@/lib/forms/number-props'
import type { LoadType } from '@/lib/queries/load-types'
import { VEHICLE_TYPES } from '@/lib/trucks/validate'

const initialState: ActionState = { error: null }

export function TruckForm({ loadTypes }: { loadTypes: LoadType[] }) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(addTruck, initialState)
  const submitLock = useRef(false)
  const lastSavedMessage = useRef<string | null>(null)

  useEffect(() => {
    if (!pending) submitLock.current = false
  }, [pending])

  // Leave the form after a successful save, so a refresh is a plain GET and
  // cannot add the same truck again.
  useEffect(() => {
    if (!state.message || state.message === lastSavedMessage.current) return

    lastSavedMessage.current = state.message
    router.replace('/truck-owner/trucks')
  }, [state.message, router])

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
            <FormMessage kind="error" compact>
              {state.fieldErrors.plate_number}
            </FormMessage>
          ) : (
            <p className="meta">5 to 12 letters, digits, spaces or dashes.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor="capacity_kg">Capacity (kg)</label>
          <input
            id="capacity_kg"
            name="capacity_kg"
            {...CAPACITY_INPUT_PROPS}
            placeholder="5000"
            required
          />
          {state.fieldErrors?.capacity_kg ? (
            <FormMessage kind="error" compact>
              {state.fieldErrors.capacity_kg}
            </FormMessage>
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
            {...YEAR_INPUT_PROPS}
            placeholder="2018"
          />
          {state.fieldErrors?.year ? (
            <FormMessage kind="error" compact>
              {state.fieldErrors.year}
            </FormMessage>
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
          <FormMessage kind="error" compact>
            {state.fieldErrors.load_type_ids}
          </FormMessage>
        ) : null}
      </fieldset>

      <PendingSubmitButton idleLabel="Add truck" />
    </form>
  )
}
