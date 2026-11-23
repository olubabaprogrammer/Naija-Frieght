// Client button that cancels one of the signed-in farmer's loads.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { cancelLoad } from '@/lib/actions/loads'

const initialState: ActionState = { error: null }

export function CancelLoadButton({ loadId }: { loadId: string }) {
  const [state, formAction, pending] = useActionState(cancelLoad, initialState)

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="load_id" value={loadId} />
      <button
        className="button button--secondary button--small"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Cancelling...' : 'Cancel load'}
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
