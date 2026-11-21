// The route of a shipment as points on a map and the place the truck is at for each stage of the journey. The module is pure: no map, no database, no browser.

import {
  coordinatesFor,
  type Coordinates,
} from '@/lib/geo/state-coordinates'
import type { ShipmentStage } from '@/lib/shipments/stages'

export type RoutePointKind = 'origin' | 'via' | 'destination'

export type RoutePoint = {
  place: string
  lat: number
  lon: number
  kind: RoutePointKind
}

const EARTH_RADIUS_KM = 6371

// Builds the ordered points of a route: the origin, the states the trip
// passes through in the order they are given, and the destination. A place
// that has no coordinate is left out, so a route with an unknown place still
// draws the part of it that is known.
export function buildRoute(
  origin: string | null | undefined,
  viaStates: readonly string[] | null | undefined,
  destination: string | null | undefined,
): RoutePoint[] {
  const points: RoutePoint[] = []

  const originPoint = toPoint(origin, 'origin')
  if (originPoint) points.push(originPoint)

  for (const state of viaStates ?? []) {
    const point = toPoint(state, 'via')
    if (point) points.push(point)
  }

  const destinationPoint = toPoint(destination, 'destination')
  if (destinationPoint) points.push(destinationPoint)

  return points
}

function toPoint(
  place: string | null | undefined,
  kind: RoutePointKind,
): RoutePoint | null {
  const trimmed = (place ?? '').trim()
  const coordinates = coordinatesFor(trimmed)

  if (!coordinates) return null

  return { place: trimmed, lat: coordinates.lat, lon: coordinates.lon, kind }
}

// Where the truck is at for a stage of the journey: at the origin when the
// load is picked up, in the middle of the route when it is on the road and at
// the destination when it has arrived or been delivered. A shipment that has
// not started yet shows the truck at the origin and a disputed one shows it on
// the road, where the dispute stopped it.
export function positionForStage(
  points: readonly RoutePoint[],
  stage: ShipmentStage | null | undefined,
): Coordinates | null {
  if (points.length === 0) return null

  const first = points[0]
  const last = points[points.length - 1]

  if (stage === null || stage === undefined || stage === 'picked_up') {
    return { lat: first.lat, lon: first.lon }
  }

  if (stage === 'arrived' || stage === 'delivered') {
    return { lat: last.lat, lon: last.lon }
  }

  return midpointOf(points)
}

// The point in the middle of the route, measured along the path and not in a
// straight line, so the marker sits on the line that is drawn on the map.
export function midpointOf(points: readonly RoutePoint[]): Coordinates | null {
  if (points.length === 0) return null
  if (points.length === 1) return { lat: points[0].lat, lon: points[0].lon }

  const total = routeDistanceKm(points)
  const half = total / 2

  let travelled = 0

  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index]
    const to = points[index + 1]
    const leg = distanceKm(from.lat, from.lon, to.lat, to.lon)

    if (travelled + leg >= half && leg > 0) {
      const ratio = (half - travelled) / leg

      return {
        lat: from.lat + (to.lat - from.lat) * ratio,
        lon: from.lon + (to.lon - from.lon) * ratio,
      }
    }

    travelled += leg
  }

  const last = points[points.length - 1]

  return { lat: last.lat, lon: last.lon }
}

// The length of the route in kilometres.
export function routeDistanceKm(points: readonly RoutePoint[]): number {
  let total = 0

  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index]
    const to = points[index + 1]

    total += distanceKm(from.lat, from.lon, to.lat, to.lon)
  }

  return total
}

// The distance between two points on the earth, in kilometres.
export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180

  const dLat = toRadians(lat2 - lat1)
  const dLon = toRadians(lon2 - lon1)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)

  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
