// Client button for withdrawing a pending request or a pending offer.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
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

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}
    </form>
  )
}
