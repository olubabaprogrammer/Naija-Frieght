// A single route line with three stops: post, match, deliver and get paid.

import styles from './landing.module.css'

const STOPS = [
  {
    title: 'Post',
    body: 'A farmer posts the load: what it is, how heavy, where it goes and when it must arrive. A truck owner posts the space left on the truck.',
  },
  {
    title: 'Match',
    body: 'The app checks load type, space, route, deadline and safe mixing. The price is shared fairly with the other loads on the same truck.',
  },
  {
    title: 'Deliver and get paid',
    body: 'The payment is held when the truck is booked. It is released to the truck owner only after the farmer confirms the delivery.',
  },
]

export function HowItWorks() {
  return (
    <section
      className={`${styles.section} ${styles.deferred}`}
      aria-labelledby="landing-how-title"
    >
      <h2 className={styles.sectionTitle} id="landing-how-title">
        How it works
      </h2>

      <div className={styles.route}>
        <div className={styles.routeTrack} aria-hidden="true">
          <svg
            className={styles.routeLineH}
            viewBox="0 0 1000 2"
            preserveAspectRatio="none"
            focusable="false"
          >
            <path d="M0 1 H1000" stroke="#D9DDE5" strokeWidth="2" />
          </svg>
          <svg
            className={styles.routeLineV}
            viewBox="0 0 2 100"
            preserveAspectRatio="none"
            focusable="false"
          >
            <path d="M1 0 V100" stroke="#D9DDE5" strokeWidth="2" />
          </svg>
          <span className={styles.tomatoH} />
          <span className={styles.tomatoV} />
        </div>

        <ol className={styles.stops}>
          {STOPS.map((stop, index) => (
            <li className={styles.stop} key={stop.title}>
              <span className={styles.stopNode} aria-hidden="true">
                {index + 1}
              </span>
              <h3 className={styles.stopTitle}>{stop.title}</h3>
              <p className={styles.stopBody}>{stop.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
