// Client button that deletes one of the signed-in truck owner's trucks.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { deleteTruck } from '@/lib/actions/trucks'

const initialState: ActionState = { error: null }

export function DeleteTruckButton({ truckId }: { truckId: string }) {
  const [state, formAction, pending] = useActionState(deleteTruck, initialState)

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="truck_id" value={truckId} />
      <button
        className="button button--secondary button--small"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Deleting...' : 'Delete'}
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
