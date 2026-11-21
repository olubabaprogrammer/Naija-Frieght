// The demo screen: it asks who the visitor is and then shows the farmer or
// the truck owner side of the demo. All the state lives in the browser.

'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { MatchLoad } from '@/lib/matching/engine'
import { FarmerDemo } from './farmer-demo'
import type { DemoHandoff, DemoHandoffStatus } from './handoff'
import { TruckOwnerDemo } from './truck-owner-demo'

type DemoRole = 'farmer' | 'truck_owner'

export function DemoScreen() {
  const [role, setRole] = useState<DemoRole | null>(null)
  // The request the farmer sent to the truck owner, shared by both sides so
  // the demo behaves like the real workflow: one side asks, the other
  // answers.
  const [handoff, setHandoff] = useState<DemoHandoff | null>(null)
  // The sample data is built from the moment the demo starts, so the dates it
  // shows are never stale. It is only built on the client, so the server and
  // the browser always render the same thing.
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
  }, [])

  // Starting a side or switching to the other side begins at the top of the
  // page, where the new dashboard is.
  useEffect(() => {
    if (role === null) return

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [role])

  function requestTruck(load: MatchLoad, tripId: string) {
    setHandoff({ load, tripId, status: 'requested' })
    // Take the visitor straight to the truck owner, who is the one that has
    // to answer the request.
    setRole('truck_owner')
  }

  function respondToRequest(status: DemoHandoffStatus) {
    setHandoff((current) => (current ? { ...current, status } : current))
  }

  function startOver() {
    setRole(null)
    setHandoff(null)
  }

  return (
    <div className="page page--wide demo">
      <header className="page-header">
        <div>
          <h1>Try the demo</h1>
          <p className="subtitle">
            The real matching engine, on sample data. Nothing is saved.
          </p>
        </div>
      </header>

      <p className="demo-note">Demo data. Nothing is saved.</p>

      {role === null ? (
        <section className="section">
          <h2>Who are you?</h2>
          <p className="meta">
            Pick a side. On the farmer side you can send a request to the
            truck owner, then switch sides to answer it as the owner. You can
            change your mind at any time.
          </p>

          <div className="demo-role-picker">
            <button
              className="button"
              type="button"
              onClick={() => setRole('farmer')}
            >
              I&apos;m a farmer
            </button>

            <button
              className="button button--secondary"
              type="button"
              onClick={() => setRole('truck_owner')}
            >
              I&apos;m a truck owner
            </button>
          </div>
        </section>
      ) : null}

      {role !== null && now === null ? (
        <section className="section">
          <p className="meta">Preparing the sample data...</p>
        </section>
      ) : null}

      {role === 'farmer' && now ? (
        <FarmerDemo now={now} handoff={handoff} onRequest={requestTruck} />
      ) : null}

      {role === 'truck_owner' && now ? (
        <TruckOwnerDemo
          now={now}
          handoff={handoff}
          onRespond={respondToRequest}
        />
      ) : null}

      {role !== null ? (
        <div className="demo-role-actions">
          <button
            className="button button--small"
            type="button"
            onClick={() =>
              setRole(role === 'farmer' ? 'truck_owner' : 'farmer')
            }
          >
            {role === 'farmer'
              ? 'Switch to the truck owner'
              : 'Switch to the farmer'}
          </button>

          <button
            className="button button--secondary button--small"
            type="button"
            onClick={startOver}
          >
            Start the demo again
          </button>
        </div>
      ) : null}

      <section className="section demo-cta">
        <h2>Ready to use it for real?</h2>
        <p className="subtitle">
          Sign up as a farmer or as a truck owner and post your first load or
          trip.
        </p>

        <div className="landing-actions">
          <Link className="button" href="/signup">
            Sign up
          </Link>
          <Link className="button button--secondary" href="/login">
            Log in
          </Link>
        </div>
      </section>
    </div>
  )
}
