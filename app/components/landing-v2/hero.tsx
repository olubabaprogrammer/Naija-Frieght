// The landing hero: the headline, the plain promise and the fit ticket.

import styles from './landing.module.css'
import { FitTicket } from './fit-ticket'
import { LandingActions } from './landing-actions'

export function Hero({ dashboardHref }: { dashboardHref: string | null }) {
  return (
    <section className={styles.hero} aria-labelledby="landing-hero-title">
      <div className={styles.heroCopy}>
        <h1 className={styles.heroTitle} id="landing-hero-title">
          Find a truck going your way.
        </h1>
        <p className={styles.heroLead}>
          Post your load or your trip. The app checks the fit, shares the price
          and holds the payment until the goods arrive.
        </p>

        <LandingActions dashboardHref={dashboardHref} />

        {dashboardHref ? null : (
          <p className={styles.heroMeta}>
            The demo runs on sample data and saves nothing.
          </p>
        )}
      </div>

      <FitTicket />
    </section>
  )
}
