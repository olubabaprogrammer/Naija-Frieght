// How full a truck is: the kilogrammes that are booked against its capacity.

import { formatNumber } from '@/lib/format'

export function FillMeter({
  bookedKg,
  capacityKg,
}: {
  bookedKg: number
  capacityKg: number
}) {
  const percent =
    capacityKg > 0
      ? Math.min(100, Math.max(0, Math.round((bookedKg / capacityKg) * 100)))
      : 0

  return (
    <div className="fill-meter">
      <div
        className="fill-meter__track"
        role="img"
        aria-label={`${percent}% of the capacity is booked`}
      >
        <div className="fill-meter__fill" style={{ width: `${percent}%` }} />
      </div>

      <p className="fill-meter__label">
        {formatNumber(bookedKg)} of {formatNumber(capacityKg)} kg booked (
        {percent}%)
      </p>
    </div>
  )
}
