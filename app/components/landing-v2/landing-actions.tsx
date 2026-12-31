// Session-aware links for the landing page: demo and sign-up, or the dashboard.

import Link from 'next/link'
import styles from './landing.module.css'

export function LandingActions({ dashboardHref }: { dashboardHref: string | null }) {
  if (dashboardHref) {
    return (
      <div className={styles.actions}>
        <Link className={styles.actionPrimary} href={dashboardHref}>
          Go to my dashboard
        </Link>
        <Link className={styles.actionSecondary} href="/demo">
          Try the demo
        </Link>
      </div>
    )
  }

  return (
    <div className={styles.actions}>
      <Link className={styles.actionPrimary} href="/demo">
        Try the demo
      </Link>
      <Link className={styles.actionSecondary} href="/signup">
        Create an account
      </Link>
      <Link className={styles.actionText} href="/login">
        Log in
      </Link>
    </div>
  )
}
