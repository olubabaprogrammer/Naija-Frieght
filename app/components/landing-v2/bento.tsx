// The restrained five-tile bento: fit checks, fair price, held payment,
// tracking and the two audiences.

import Link from 'next/link'
import styles from './landing.module.css'
import { TrackingIsland } from './tracking-island'

const FIT_CHECKS = [
  'Carries this load type',
  'Enough space on the truck',
  'Route covers the trip',
  'Leaves before the deadline',
  'Mixes safely with the cargo on board',
]

const STAGES = [
  { name: 'Paid', detail: 'by the farmer' },
  { name: 'Held', detail: 'by the app' },
  { name: 'Delivered', detail: 'confirmed by the farmer' },
  { name: 'Released', detail: 'to the truck owner' },
]

export function Bento({ dashboardHref }: { dashboardHref: string | null }) {
  const accountHref = dashboardHref ?? '/signup'
  const accountLabel = dashboardHref ? 'Go to my dashboard' : 'Create an account'

  return (
    <section
      className={`${styles.section} ${styles.deferred}`}
      aria-labelledby="landing-what-title"
    >
      <h2 className={styles.sectionTitle} id="landing-what-title">
        What the app does
      </h2>

      <div className={styles.bento}>
        <article className={`${styles.tile} ${styles.fitTile}`}>
          <h3 className={styles.tileTitle}>Fit checks that say why</h3>
          <p className={styles.tileBody}>
            Every truck is tested against your load on five things. A truck that
            cannot carry it is shown with the reason, not a vague no.
          </p>
          <p className={styles.checkTitle}>The five checks</p>
          <ul className={styles.bentoChecks}>
            {FIT_CHECKS.map((check) => (
              <li className={styles.bentoCheck} key={check}>
                <span className={styles.bentoCheckMark} aria-hidden="true" />
                <span>{check}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className={`${styles.tile} ${styles.priceTile}`}>
          <p className={styles.label}>Example</p>
          <h3 className={styles.tileTitle}>Fair price sharing</h3>
          <dl className={styles.sum}>
            <div>
              <dt>Full truck</dt>
              <dd>₦150,000</dd>
            </div>
            <div>
              <dt>Your load</dt>
              <dd>800 of 5,000 kg</dd>
            </div>
            <div>
              <dt>Your distance</dt>
              <dd>340 of 900 km</dd>
            </div>
            <div>
              <dt>Share of the truck</dt>
              <dd>About 6%</dd>
            </div>
            <div className={styles.sumTotal}>
              <dt>You pay</dt>
              <dd>About ₦9,000</dd>
            </div>
          </dl>
          <p className={styles.note}>The app rounds down to whole naira.</p>
        </article>

        <article className={`${styles.tile} ${styles.heldTile}`}>
          <h3 className={styles.tileTitle}>Payment held until delivery</h3>
          <p className={styles.heldBody}>
            The farmer pays when the owner accepts. The app holds the money and
            releases it only after the farmer confirms the delivery.
          </p>
          <ol className={styles.stageList}>
            {STAGES.map((stage) => (
              <li className={styles.stageRow} key={stage.name}>
                <span>{stage.name}</span>
                <span>{stage.detail}</span>
              </li>
            ))}
          </ol>
        </article>

        <article className={`${styles.tile} ${styles.trackingTile}`}>
          <h3 className={styles.tileTitle}>Each stage, in order</h3>
          <p className={styles.tileBody}>
            The truck owner marks pick-up, transit, arrival and delivery. The
            farmer sees where the load has reached. These are marked stages,
            not live GPS.
          </p>
          <TrackingIsland />
        </article>

        <article className={`${styles.tile} ${styles.audienceTile}`}>
          <div className={styles.audienceBlock}>
            <h3 className={styles.audienceTitle}>Need a truck?</h3>
            <p className={styles.audienceBody}>
              Post your load and see the trucks that fit before you choose one.
            </p>
            <Link className={styles.actionSecondary} href={accountHref}>
              {accountLabel}
            </Link>
          </div>
          <div className={styles.audienceBlock}>
            <h3 className={styles.audienceTitle}>Have space?</h3>
            <p className={styles.audienceBody}>
              Post your trip and fill the space on a road you already drive.
            </p>
            <Link className={styles.actionSecondary} href={accountHref}>
              {accountLabel}
            </Link>
          </div>
        </article>
      </div>
    </section>
  )
}
