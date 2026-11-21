// A person on the marketplace: the photo or the initials, the name, the
// business name and the home state. No phone number is shown here.

import type { MarketplacePerson } from '@/lib/queries/marketplace'
import { initials } from '@/lib/avatar/path'

export function PersonChip({
  person,
  fallbackName,
  tag,
}: {
  person: MarketplacePerson
  fallbackName: string
  tag?: string
}) {
  const name = person.name?.trim() || fallbackName

  return (
    <div className="marketplace-person">
      {person.avatar_url ? (
        <img
          className="marketplace-person__photo"
          src={person.avatar_url}
          alt={`Photo of ${name}`}
          width={44}
          height={44}
        />
      ) : (
        <div
          className="marketplace-person__photo marketplace-person__photo--empty"
          aria-hidden="true"
        >
          {initials(person.name)}
        </div>
      )}

      <div className="marketplace-person__body">
        <p className="marketplace-person__name">
          {name}
          {tag ? <span className="badge badge--accepted">{tag}</span> : null}
        </p>

        {person.business_name ? (
          <p className="meta">{person.business_name}</p>
        ) : null}

        {person.home_state ? (
          <p className="meta">Based in {person.home_state}</p>
        ) : null}
      </div>
    </div>
  )
}
