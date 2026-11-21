// The route of a shipment on a map: the line of the trip, the places it goes through and the truck at the stage the journey is at.

'use client'

import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {
  buildRoute,
  positionForStage,
  type RoutePoint,
} from '@/lib/geo/route'
import type { ShipmentStage } from '@/lib/shipments/stages'

// Leaflet looks for its own images with a relative path, which does not work
// in a bundled app. The icons are served from /public/leaflet, so the default
// markers show up instead of a broken image.
L.Icon.Default.mergeOptions({
  iconRetinaUrl: '/leaflet/marker-icon-2x.png',
  iconUrl: '/leaflet/marker-icon.png',
  shadowUrl: '/leaflet/marker-shadow.png',
})

// The tiles of OpenStreetMap. They are free to use as long as the attribution
// is shown, which the map does.
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

// The truck, drawn as an icon of its own so it stands out from the pins of
// the places the route goes through.
const TRUCK_ICON = L.divIcon({
  className: 'route-map__marker route-map__marker--truck',
  html: [
    '<span class="route-map__truck" aria-hidden="true">',
    '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false">',
    '<path fill="#1f7a4d" d="M2 6h11v9H2z"></path>',
    '<path fill="#165c39" d="M13 9h4.2l3.3 3.2V15h-7.5z"></path>',
    '<circle cx="6.5" cy="17" r="2.2" fill="#16191d"></circle>',
    '<circle cx="17.5" cy="17" r="2.2" fill="#16191d"></circle>',
    '</svg>',
    '</span>',
  ].join(''),
  iconSize: [30, 30],
  iconAnchor: [15, 15],
})

export type RouteMapProps = {
  origin: string | null | undefined
  viaStates: string[] | null | undefined
  destination: string | null | undefined
  stage: ShipmentStage | null | undefined
}

export default function RouteMap({
  origin,
  viaStates,
  destination,
  stage,
}: RouteMapProps) {
  // The points only change when the route changes, not on every render.
  const routeKey = JSON.stringify([origin, viaStates, destination])

  const points = useMemo(
    () => buildRoute(origin, viaStates, destination),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routeKey],
  )

  const positions = useMemo(
    () => points.map((point) => [point.lat, point.lon] as [number, number]),
    [points],
  )

  const truck = useMemo(
    () => positionForStage(points, stage),
    [points, stage],
  )

  if (points.length === 0) {
    return (
      <div className="route-map route-map--empty">
        <p className="meta">
          The route of this shipment could not be drawn on the map.
        </p>
        <p className="route-map__caption">Stage-based position, not live GPS</p>
      </div>
    )
  }

  const center = positions[0]

  return (
    <div className="route-map">
      <MapContainer
        className="route-map__canvas"
        center={center}
        zoom={6}
        scrollWheelZoom={false}
        attributionControl={true}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />

        {positions.length > 1 ? (
          <Polyline
            positions={positions}
            pathOptions={{ color: '#1f7a4d', weight: 4, opacity: 0.85 }}
          />
        ) : null}

        {points.map((point) => (
          <Marker key={`${point.kind}-${point.place}`} position={[point.lat, point.lon]}>
            <Popup>
              <strong>{point.place}</strong>
              <br />
              {LABELS[point.kind]}
            </Popup>
          </Marker>
        ))}

        {truck ? <TruckMarker position={truck} /> : null}

        <FitBounds points={points} />
      </MapContainer>

      <p className="route-map__caption">Stage-based position, not live GPS</p>
    </div>
  )
}

const LABELS: Record<RoutePoint['kind'], string> = {
  origin: 'Pick-up',
  via: 'Passing through',
  destination: 'Drop-off',
}

// The truck marker. It keeps the same marker on the map and moves it to the
// new place, so the movement between two stages is animated by the browser
// and not by the map library.
function TruckMarker({ position }: { position: { lat: number; lon: number } }) {
  const markerRef = useRef<L.Marker | null>(null)

  useEffect(() => {
    markerRef.current?.setLatLng([position.lat, position.lon])
  }, [position])

  return (
    <Marker
      ref={markerRef}
      position={[position.lat, position.lon]}
      icon={TRUCK_ICON}
      zIndexOffset={1000}
      title="The truck"
    />
  )
}

// Moves the map so that the whole route is in sight when it changes.
function FitBounds({ points }: { points: RoutePoint[] }) {
  const map = useMap()

  useEffect(() => {
    if (points.length === 0) return

    const bounds = L.latLngBounds(
      points.map((point) => [point.lat, point.lon] as [number, number]),
    )

    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 9 })
  }, [map, points])

  return null
}
