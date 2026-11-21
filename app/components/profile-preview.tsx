// A live preview of the public profile card, built from the values the user is
// typing in the Edit profile modal.

import { initials } from '@/lib/avatar/path'

export function ProfilePreview({
  name,
  phone,
  avatarUrl,
  bio,
  role,
  truckPlate,
}: {
  name: string
  phone: string
  avatarUrl: string | null
  bio: string
  role: string
  truckPlate?: string | null
}) {
  return (
    <div className="driver-card profile-preview">
      {avatarUrl ? (
        <img
          className="driver-card__photo"
          src={avatarUrl}
          alt={`Photo of ${name}`}
          width={72}
          height={72}
        />
      ) : (
        <div
          className="driver-card__photo driver-card__photo--empty"
          aria-hidden="true"
        >
          {initials(name)}
        </div>
      )}

      <div className="driver-card__body">
        <p className="driver-card__label">Preview</p>
        <p className="driver-card__name">{name || 'Your name'}</p>

        <p>
          <span className="badge">{role}</span>
        </p>

        {truckPlate ? <p className="meta">Drives {truckPlate}</p> : null}

        {bio ? <p className="meta">{bio}</p> : null}

        {phone ? (
          <span className="button button--small profile-preview__phone">
            Call {phone}
          </span>
        ) : (
          <p className="meta">No phone number given yet.</p>
        )}
      </div>
    </div>
  )
}
