// Client button the truck owner presses to move a shipment to its next stage.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { advanceShipment } from '@/lib/actions/shipments'

const initialState: ActionState = { error: null }

export function AdvanceStageButton({
  matchId,
  stage,
  label,
}: {
  matchId: string
  stage: string
  label: string
}) {
  const [state, formAction, pending] = useActionState(
    advanceShipment,
    initialState,
  )

  return (
    <form action={formAction} className="shipment-action">
      <input type="hidden" name="match_id" value={matchId} />
      <input type="hidden" name="stage" value={stage} />

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Saving...' : label}
      </button>

      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.message ? <p className="form-success">{state.message}</p> : null}
    </form>
  )
}
