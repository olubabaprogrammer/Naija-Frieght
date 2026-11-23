// The signed-in user's profile card and the Edit profile dialog. Both the
// farmer and the truck owner dashboards use this component.

import { FormMessage } from '@/app/components/form-message'
import { avatarPublicUrl } from '@/lib/avatar/path'
import type { Profile } from '@/lib/dashboard'
import { displayName } from '@/lib/profile/display-name'
import { getLoadTypes, type LoadType } from '@/lib/queries/load-types'
import {
  getProfileEditorData,
  type EditorTruck,
} from '@/lib/queries/profile-editor'
import { EditProfileModal } from './edit-profile-modal'
import { ProfileCard } from './profile-card'

const ROLE_LABELS: Record<Profile['role'], string> = {
  farmer: 'Farmer',
  truck_owner: 'Truck owner',
}

export async function MyProfile({
  profile,
  email,
  title,
  description,
  truckPlate,
}: {
  profile: Profile
  email?: string | null
  title: string
  description: string
  truckPlate?: string | null
}) {
  const name = displayName(profile.full_name, email, profile.role)

  let trucks: EditorTruck[] = []
  let loadTypes: LoadType[] = []
  let editorError: string | null = null

  if (profile.role === 'truck_owner') {
    const [editorResult, loadTypesResult] = await Promise.all([
      getProfileEditorData(profile.id),
      getLoadTypes(),
    ])

    trucks = editorResult.data.trucks
    loadTypes = loadTypesResult.data
    editorError =
      [editorResult.error, loadTypesResult.error]
        .filter((error): error is string => Boolean(error))
        .join(' ') || null
  }

  const plate = truckPlate ?? trucks[0]?.plate_number ?? null

  return (
    <section className="section">
      <h2>{title}</h2>
      <p className="meta">{description}</p>

      {editorError ? (
        <FormMessage kind="error">{editorError}</FormMessage>
      ) : null}

      <ProfileCard
        person={{
          name,
          phone: profile.phone,
          avatar_url: avatarPublicUrl(profile.avatar_path),
          bio: profile.bio ?? null,
          role: ROLE_LABELS[profile.role],
          truck_plate: plate,
        }}
        title="Your profile"
        action={
          <EditProfileModal
            profile={profile}
            email={email}
            truckPlate={plate}
            loadTypes={loadTypes}
            trucks={trucks}
          />
        }
      />
    </section>
  )
}
