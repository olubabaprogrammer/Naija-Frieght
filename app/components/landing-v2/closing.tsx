// The closing line and the last set of session-aware actions.

import styles from './landing.module.css'
import { LandingActions } from './landing-actions'

export function Closing({ dashboardHref }: { dashboardHref: string | null }) {
  return (
    <section
      className={`${styles.closing} ${styles.deferred}`}
      aria-labelledby="landing-closing-title"
    >
      <h2 className={styles.closingTitle} id="landing-closing-title">
        Move the harvest. Fill the truck.
      </h2>
      <p className={styles.closingLead}>
        Post your load or your trip and see the fit, the shared price and the
        held payment before anyone commits.
      </p>
      <LandingActions dashboardHref={dashboardHref} />
    </section>
  )
}
