// Client button for withdrawing a pending request or a pending offer.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { cancelMatch } from '@/lib/actions/marketplace'

const initialState: ActionState = { error: null }

export function CancelMatchButton({
  matchId,
  label = 'Cancel request',
}: {
  matchId: string
  label?: string
}) {
  const [state, formAction, pending] = useActionState(
    cancelMatch,
    initialState,
  )

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="match_id" value={matchId} />
      <button
        className="button button--secondary button--small"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Cancelling...' : label}
      </button>

      {state.error ? <span className="form-error">{state.error}</span> : null}
      {state.message ? (
        <span className="form-success">{state.message}</span>
      ) : null}
    </form>
  )
}
