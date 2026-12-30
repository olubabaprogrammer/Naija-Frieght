// A person card: the photo, the name, the role, how to call and a short
// description. The driver card, the demo cards and the dashboard profile
// cards are built from the same pieces.

import type { ReactNode } from 'react'
import { initials } from '@/lib/avatar/path'

export type PersonProfile = {
  name: string | null
  phone: string | null
  avatar_url: string | null
  bio: string | null
  role?: string | null
  truck_plate?: string | null
}

export function ProfileCard({
  person,
  title,
  subtitle,
  fallbackName = 'User',
  action,
}: {
  person: PersonProfile
  title: string
  subtitle?: string | null
  fallbackName?: string
  action?: ReactNode
}) {
  const name = person.name?.trim() || fallbackName

  return (
    <div className="driver-card">
      {person.avatar_url ? (
        <img
          className="driver-card__photo"
          src={person.avatar_url}
          alt={`Photo of ${name}`}
          width={72}
          height={72}
        />
      ) : (
        <div
          className="driver-card__photo driver-card__photo--empty"
          aria-hidden="true"
        >
          {initials(person.name)}
        </div>
      )}

      <div className="driver-card__body">
        <p className="driver-card__label label-caps">{title}</p>
        <p className="driver-card__name">{name}</p>

        {action ? <div className="driver-card__action">{action}</div> : null}

        {person.role ? (
          <p>
            <span className="badge">{person.role}</span>
          </p>
        ) : null}

        {subtitle ? <p className="meta">{subtitle}</p> : null}

        {person.truck_plate ? (
          <p className="meta">Drives {person.truck_plate}</p>
        ) : null}

        {person.bio ? <p className="meta">{person.bio}</p> : null}

        {person.phone ? (
          <a
            className="button button--small"
            href={`tel:${person.phone.replace(/[^+0-9]/g, '')}`}
          >
            Call {person.phone}
          </a>
        ) : (
          <p className="meta">No phone number given yet.</p>
        )}
      </div>
    </div>
  )
}
