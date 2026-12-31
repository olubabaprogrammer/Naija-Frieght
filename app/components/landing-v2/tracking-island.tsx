// Code-splits the tracking island and mounts it just before it is seen.

'use client'

import dynamic from 'next/dynamic'
import styles from './landing.module.css'
import { LazyMount } from './lazy-mount'
import { TrackingStatic } from './tracking-static'

const TrackingRoute = dynamic(
  () => import('./tracking-route').then((module) => module.TrackingRoute),
  {
    ssr: false,
    loading: () => <TrackingStatic />,
  },
)

export function TrackingIsland() {
  return (
    <LazyMount
      className={styles.trackingSlot}
      placeholder={<TrackingStatic />}
    >
      <TrackingRoute />
    </LazyMount>
  )
}
