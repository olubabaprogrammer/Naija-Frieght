// The form an admin uses to resolve a disputed payment, with a confirmation step.

'use client'

import { useActionState, useState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import { resolveDispute } from '@/lib/actions/admin'
import type { ActionState } from '@/lib/auth/types'

const initialState: ActionState = { error: null }

export function ResolveDisputeForm({ matchId }: { matchId: string }) {
  const [state, formAction, pending] = useActionState(resolveDispute, initialState)
  const [decision, setDecision] = useState('release')
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)

  const decisionLabel =
    decision === 'refund'
      ? 'Approve the refund to the farmer'
      : 'Approve the payout to the truck owner'

  return (
    <form action={formAction} className="form">
      <input name="match_id" type="hidden" value={matchId} />

      {state.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}

      <fieldset className="fieldset">
        <legend className="legend">The decision</legend>

        <div className="checkbox-grid">
          <label className="checkbox-option" htmlFor="decision_release">
            <input
              checked={decision === 'release'}
              id="decision_release"
              name="decision"
              onChange={() => setDecision('release')}
              type="radio"
              value="release"
            />
            Approve payout to truck owner
          </label>

          <label className="checkbox-option" htmlFor="decision_refund">
            <input
              checked={decision === 'refund'}
              id="decision_refund"
              name="decision"
              onChange={() => setDecision('refund')}
              type="radio"
              value="refund"
            />
            Approve refund to farmer
          </label>
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="note">Note</label>
        <textarea
          id="note"
          name="note"
          onChange={(event) => setNote(event.target.value)}
          placeholder="Why is this the right decision?"
          required
          rows={3}
          value={note}
        />
        <p className="meta">
          The note is kept in the log of the admin actions.
        </p>
      </div>

      {confirming ? (
        <div className="confirm-box">
          <p className="confirm-box__title">Are you sure?</p>
          <p className="meta">
            {decisionLabel}. The note is: “{note.trim()}”
          </p>
          <p className="meta">
            This records the decision only. You still have to send the money
            yourself.
          </p>

          <div className="row-form">
            <button className="button" disabled={pending} type="submit">
              {pending ? 'Resolving...' : 'Yes, resolve the dispute'}
            </button>
            <button
              className="button button--secondary"
              disabled={pending}
              onClick={() => setConfirming(false)}
              type="button"
            >
              Go back
            </button>
          </div>
        </div>
      ) : (
        <div className="row-form">
          <button
            className="button"
            disabled={pending || note.trim().length === 0}
            onClick={() => setConfirming(true)}
            type="button"
          >
            Review decision
          </button>
        </div>
      )}
    </form>
  )
}
