// Loads the map of the route in the browser only, because Leaflet needs the window object to work.

'use client'

import dynamic from 'next/dynamic'
import type { RouteMapProps } from '@/app/shipments/[matchId]/route-map'

const RouteMap = dynamic(() => import('@/app/shipments/[matchId]/route-map'), {
  ssr: false,
  loading: () => (
    <p className="meta">The map of the route is loading...</p>
  ),
})

export function RouteMapClient(props: RouteMapProps) {
  return <RouteMap {...props} />
}
