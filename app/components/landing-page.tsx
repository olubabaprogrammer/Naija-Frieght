// The public landing page: what the app promises, how it works and where to
// go next. The buttons follow the session of the visitor.

import Link from 'next/link'
import { HeroScene } from '@/app/components/hero-scene'

const STEPS = [
  {
    title: 'Post your load',
    body: 'A farmer says what the cargo is, how heavy it is, where it goes and when it has to arrive. A truck owner posts the route, the truck and the space that is left.',
  },
  {
    title: 'We find the truck',
    body: 'The matching engine checks every truck against the load: the cargo type, the space, the route, the deadline and the loads that are already on board. Every check is explained.',
  },
  {
    title: 'The load is carried and paid for',
    body: 'The farmer pays when the truck owner accepts. The money is held until the load is delivered, and the shipment is tracked from the pick-up to the drop-off.',
  },
]

const FEATURES = [
  {
    title: 'Smart matching',
    body: 'Trucks are ranked against your load, and the ones that cannot carry it are shown with the exact reason: no space, the wrong route, too late, or cargo that cannot travel together.',
  },
  {
    title: 'Payment held until delivery',
    body: 'The money is held when the farmer pays and only released to the truck owner when the farmer confirms the delivery. A problem on the way puts the payment on hold.',
  },
  {
    title: 'Live shipment tracking',
    body: 'The truck owner marks the load as picked up, in transit and arrived. The farmer confirms the delivery, and the whole journey is on one timeline.',
  },
]

function LandingActions({ dashboardHref }: { dashboardHref: string | null }) {
  if (dashboardHref) {
    return (
      <div className="landing-actions">
        <Link className="button" href={dashboardHref}>
          Go to my dashboard
        </Link>
        <Link className="button button--secondary" href="/demo">
          Try the demo
        </Link>
      </div>
    )
  }

  return (
    <div className="landing-actions">
      <Link className="button" href="/demo">
        Try the demo
      </Link>
      <Link className="button button--secondary" href="/signup">
        Sign up
      </Link>
      <Link className="button button--secondary" href="/login">
        Log in
      </Link>
    </div>
  )
}

export function LandingPage({
  dashboardHref = null,
}: {
  dashboardHref?: string | null
}) {
  return (
    <div className="landing">
      <main className="landing-main">
        <section className="landing-hero">
          <h1 className="landing-hero__title">
            The truck for your load, found for you.
          </h1>

          <p className="landing-hero__promise">
            One promise: your money is held until your load is delivered.
          </p>

          <HeroScene />

          <LandingActions dashboardHref={dashboardHref} />

          <p className="landing-hero__meta">
            For Nigerian farmers and truck owners. The demo runs on sample data
            and saves nothing.
          </p>
        </section>

        <section className="section landing-section">
          <h2>How it works</h2>

          <ol className="landing-steps">
            {STEPS.map((step, index) => (
              <li className="landing-step" key={step.title}>
                <span className="landing-step__number">{index + 1}</span>
                <h3 className="landing-step__title">{step.title}</h3>
                <p className="landing-step__body">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section landing-section">
          <h2>What you get</h2>

          <div className="landing-features">
            {FEATURES.map((feature) => (
              <div className="landing-feature" key={feature.title}>
                <h3 className="landing-feature__title">{feature.title}</h3>
                <p className="landing-feature__body">{feature.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="section landing-section landing-cta">
          <h2>See it work first</h2>
          <p className="subtitle">
            The demo walks through a real match: the load, the trucks that are
            checked and why they fit, and the journey of the load from the
            request to the payment.
          </p>

          <LandingActions dashboardHref={dashboardHref} />
        </section>
      </main>

      <footer className="landing-footer">
        <p className="meta">
          Naija Freight — freight matching for Nigerian farmers and truck
          owners.
        </p>
      </footer>
    </div>
  )
}
