// Client form the farmer uses to report a problem on a shipment that is on the way.

'use client'

import { useActionState, useState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { reportProblem } from '@/lib/actions/shipments'

const initialState: ActionState = { error: null }

export function ReportProblemForm({ matchId }: { matchId: string }) {
  const [state, formAction, pending] = useActionState(reportProblem, initialState)
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <div className="shipment-action">
        <button
          className="button button--secondary"
          type="button"
          onClick={() => setAsking(true)}
        >
          Report a problem
        </button>
      </div>
    )
  }

  return (
    <form action={formAction} className="shipment-action">
      <input type="hidden" name="match_id" value={matchId} />

      <div className="field">
        <label htmlFor={`problem-${matchId}`}>
          What went wrong? (this is required)
        </label>
        <textarea
          id={`problem-${matchId}`}
          name="note"
          rows={3}
          placeholder="The load was damaged on the way, half of the bags are wet."
        />
      </div>

      <div className="row-form">
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Sending...' : 'Send the report'}
        </button>

        <button
          className="button button--secondary"
          type="button"
          onClick={() => setAsking(false)}
          disabled={pending}
        >
          Cancel
        </button>
      </div>

      <p className="meta">
        Reporting a problem puts the payment on hold until it has been
        reviewed.
      </p>

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}
    </form>
  )
}
