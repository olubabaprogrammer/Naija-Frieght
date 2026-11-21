// The timeline of a shipment, shared by the shipment page and the admin pages.

import { formatDateTime } from '@/lib/format'
import type { TimelineEntry } from '@/lib/shipments/stages'

export function ShipmentTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="timeline">
      {entries.map((entry) => (
        <li
          className={`timeline-item ${
            entry.done ? 'timeline-item--done' : 'timeline-item--todo'
          } ${entry.disputed ? 'timeline-item--disputed' : ''}`}
          key={entry.key}
        >
          <span className="timeline-dot" aria-hidden="true" />
          <div className="timeline-body">
            <p className="timeline-label">{entry.label}</p>
            {entry.timestamp ? (
              <p className="timeline-time">{formatDateTime(entry.timestamp)}</p>
            ) : (
              <p className="timeline-time timeline-time--todo">Not yet</p>
            )}
            {entry.detail ? <p className="meta">{entry.detail}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  )
}
