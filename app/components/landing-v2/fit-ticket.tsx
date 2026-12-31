// The hero fit ticket: five real checks tick off once, then the matched stamp.

'use client'

import { useEffect, useState } from 'react'
import styles from './landing.module.css'

const CHECKS = [
  'Carries this load type',
  'Enough space: 3,200 kg free',
  'Route covers Kaduna to Lagos',
  'Leaves before the deadline',
  'Mixes safely with the cargo on board',
]

const STEP_MS = 520

export function FitTicket() {
  const [revealed, setRevealed] = useState(0)
  const done = revealed >= CHECKS.length

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timers: ReturnType<typeof setTimeout>[] = []

    const clearTimers = () => {
      timers.forEach(clearTimeout)
      timers = []
    }

    const run = () => {
      clearTimers()

      if (query.matches) {
        setRevealed(CHECKS.length)
        return
      }

      setRevealed(0)
      CHECKS.forEach((_, index) => {
        timers.push(
          setTimeout(() => setRevealed(index + 1), STEP_MS * (index + 1)),
        )
      })
    }

    run()
    query.addEventListener('change', run)

    return () => {
      clearTimers()
      query.removeEventListener('change', run)
    }
  }, [])

  return (
    <aside className={styles.ticket} aria-labelledby="landing-ticket-title">
      <div className={styles.ticketHead}>
        <p className={styles.ticketLabel}>Sample load</p>
        <p className={styles.ticketLabel}>Consignment note</p>
      </div>

      <h2 className={styles.ticketTitle} id="landing-ticket-title">
        The fit check
      </h2>

      <dl className={styles.ticketRows}>
        <dt>Load</dt>
        <dd>
          <span className={styles.loadChip}>
            <span className={styles.loadDot} aria-hidden="true" />
            800 kg tomatoes
          </span>
        </dd>
        <dt>Route</dt>
        <dd>Kaduna to Lagos</dd>
        <dt>Truck</dt>
        <dd>3,200 kg free</dd>
      </dl>

      <ul className={styles.checks}>
        {CHECKS.map((check, index) => (
          <li
            className={
              index < revealed
                ? `${styles.check} ${styles.checkDone}`
                : styles.check
            }
            key={check}
          >
            <span className={styles.checkMark} aria-hidden="true">
              ✓
            </span>
            <span>{check}</span>
          </li>
        ))}
      </ul>

      {done ? (
        <p className={`${styles.stamp} ${styles.stampOn}`} role="status">
          Matched
        </p>
      ) : null}
    </aside>
  )
}
