// The isolated landing page: Archivo type, haze backdrop and landing-only tokens.

import { Archivo } from 'next/font/google'
import styles from './landing.module.css'
import { Bento } from './bento'
import { Closing } from './closing'
import { Hero } from './hero'
import { HowItWorks } from './how-it-works'

const archivo = Archivo({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-landing',
  axes: ['wdth'],
})

export function LandingPage({
  dashboardHref = null,
}: {
  dashboardHref?: string | null
}) {
  return (
    <div className={`${styles.landing} ${archivo.variable}`}>
      <main className={styles.main}>
        <Hero dashboardHref={dashboardHref} />
        <HowItWorks />
        <Bento dashboardHref={dashboardHref} />
        <Closing dashboardHref={dashboardHref} />
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <p>
            Naija Freight. Freight matching for Nigerian farms and trucks.
          </p>
        </div>
      </footer>
    </div>
  )
}
