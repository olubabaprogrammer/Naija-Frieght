// Client buttons for a farmer to accept or decline a driver's offer.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { acceptOffer, declineOffer } from '@/lib/actions/marketplace'

const initialState: ActionState = { error: null }

export function OfferActions({ matchId }: { matchId: string }) {
  const [acceptState, acceptAction, acceptPending] = useActionState(
    acceptOffer,
    initialState,
  )
  const [declineState, declineAction, declinePending] = useActionState(
    declineOffer,
    initialState,
  )

  const error = acceptState.error ?? declineState.error
  const message = acceptState.message ?? declineState.message
  const busy = acceptPending || declinePending

  return (
    <div className="request-actions">
      <form action={acceptAction} className="row-form">
        <input type="hidden" name="match_id" value={matchId} />
        <button className="button button--small" type="submit" disabled={busy}>
          {acceptPending ? 'Accepting...' : 'Accept offer'}
        </button>
      </form>

      <form action={declineAction} className="row-form">
        <input type="hidden" name="match_id" value={matchId} />
        <button
          className="button button--secondary button--small"
          type="submit"
          disabled={busy}
        >
          {declinePending ? 'Declining...' : 'Decline'}
        </button>
      </form>

      {error ? <span className="form-error">{error}</span> : null}
      {message ? <span className="form-success">{message}</span> : null}
    </div>
  )
}
