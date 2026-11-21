// The little line of a route on a marketplace card: the origin, the states
// the trip passes through and the destination.

export function RouteLine({
  origin,
  viaStates,
  destination,
}: {
  origin: string
  viaStates: string[] | null
  destination: string
}) {
  const via = (viaStates ?? []).filter(Boolean)

  return (
    <p className="route-line">
      <span className="route-line__stop route-line__stop--start">{origin}</span>

      {via.map((state) => (
        <span className="route-line__part" key={state}>
          <span className="route-line__arrow" aria-hidden="true">
            →
          </span>
          <span className="route-line__via">{state}</span>
        </span>
      ))}

      <span className="route-line__part">
        <span className="route-line__arrow" aria-hidden="true">
          →
        </span>
        <span className="route-line__stop route-line__stop--end">
          {destination}
        </span>
      </span>
    </p>
  )
}
