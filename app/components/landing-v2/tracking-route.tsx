// The lazily loaded tracking island: pick a stage and the tomato marker moves.

'use client'

import { useState } from 'react'
import styles from './landing.module.css'

const STAGES = [
  {
    label: 'Picked up',
    note: 'The truck owner marks the load picked up.',
  },
  {
    label: 'In transit',
    note: 'The truck owner marks the load in transit.',
  },
  {
    label: 'Arrived',
    note: 'The truck owner marks it arrived at the destination.',
  },
  {
    label: 'Delivered',
    note: 'The farmer confirms delivery and the payment is released.',
  },
]

const MARKERS = [
  styles.marker0,
  styles.marker1,
  styles.marker2,
  styles.marker3,
]

export function TrackingRoute() {
  const [active, setActive] = useState(0)

  return (
    <div className={styles.track}>
      <div className={styles.trackLine}>
        <svg
          className={styles.trackSvg}
          viewBox="0 0 300 18"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <line
            x1="2"
            y1="9"
            x2="298"
            y2="9"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0.4"
          />
        </svg>
        <span
          className={`${styles.trackMarker} ${MARKERS[active]}`}
          aria-hidden="true"
        />
      </div>

      <div
        className={styles.stageButtons}
        role="group"
        aria-label="Shipment stages"
      >
        {STAGES.map((stage, index) => (
          <button
            key={stage.label}
            type="button"
            className={
              index === active
                ? `${styles.stageButton} ${styles.stageButtonActive}`
                : styles.stageButton
            }
            aria-pressed={index === active}
            onClick={() => setActive(index)}
          >
            <span className={styles.stageDot} aria-hidden="true" />
            {stage.label}
          </button>
        ))}
      </div>

      <p className={styles.stageNote} aria-live="polite">
        {STAGES[active].note}
      </p>
    </div>
  )
}
