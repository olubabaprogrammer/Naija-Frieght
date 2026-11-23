// Client form for posting a load: type, weight, route and deadline.

'use client'

import { useActionState, useEffect, useRef } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { postLoad } from '@/lib/actions/loads'
import { PendingSubmitButton } from '@/app/components/pending-submit-button'
import { WEIGHT_INPUT_PROPS } from '@/lib/forms/number-props'
import type { LoadType } from '@/lib/queries/load-types'
import { StateSelect } from '@/app/components/state-select'

const initialState: ActionState = { error: null }

export function LoadForm({ loadTypes }: { loadTypes: LoadType[] }) {
  const [state, formAction, pending] = useActionState(postLoad, initialState)
  const submitLock = useRef(false)

  useEffect(() => {
    if (!pending) submitLock.current = false
  }, [pending])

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
        <label htmlFor="load_type_id">Load type</label>
        <select id="load_type_id" name="load_type_id" required defaultValue="">
          <option value="" disabled>
            Select a load type
          </option>
          {loadTypes.map((loadType) => (
            <option key={loadType.id} value={loadType.id}>
              {loadType.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          name="description"
          rows={3}
          placeholder="What are you transporting?"
        />
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="weight_kg">Weight (kg)</label>
          <input
            id="weight_kg"
            name="weight_kg"
            {...WEIGHT_INPUT_PROPS}
            placeholder="1200"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="deadline">Deadline</label>
          <input id="deadline" name="deadline" type="date" required />
        </div>
      </div>

      <div className="grid-2">
        <StateSelect id="load_origin" name="origin" label="Origin" />
        <StateSelect id="load_destination" name="destination" label="Destination" />
      </div>

      <PendingSubmitButton idleLabel="Post load" />
    </form>
  )
}
