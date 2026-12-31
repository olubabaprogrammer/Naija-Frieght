// The quiet placeholder for the lazily mounted tracking line.

import styles from './landing.module.css'

export function TrackingStatic() {
  return (
    <div className={styles.trackStatic} aria-hidden="true">
      <svg
        className={styles.staticLine}
        viewBox="0 0 300 18"
        preserveAspectRatio="none"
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
          opacity="0.35"
        />
      </svg>
      <p className={styles.staticCaption}>
        Picked up, in transit, arrived, delivered.
      </p>
    </div>
  )
}
