// The Profile tab of the Edit profile modal: the photo, the name and phone,
// the home state, the business name, the bio and a live preview of the card.

'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { updateProfileDetails } from '@/lib/actions/profile'
import { avatarPublicUrl, initials } from '@/lib/avatar/path'
import { validateAvatar } from '@/lib/avatar/validate'
import { NIGERIAN_STATES } from '@/lib/constants'
import type { Profile } from '@/lib/dashboard'
import { displayName } from '@/lib/profile/display-name'
import { ProfilePreview } from './profile-preview'

const initialState: ActionState = { error: null }

const ROLE_LABELS: Record<Profile['role'], string> = {
  farmer: 'Farmer',
  truck_owner: 'Truck owner',
}

export function EditProfilePanel({
  profile,
  email,
  truckPlate,
  onDirty,
  onSaved,
}: {
  profile: Profile
  email?: string | null
  truckPlate?: string | null
  onDirty: () => void
  onSaved: () => void
}) {
  const [state, formAction, pending] = useActionState(
    updateProfileDetails,
    initialState,
  )
  const router = useRouter()
  const lastState = useRef<ActionState | null>(null)
  const objectUrl = useRef<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const [fullName, setFullName] = useState(profile.full_name ?? '')
  const [phone, setPhone] = useState(profile.phone ?? '')
  const [homeState, setHomeState] = useState(profile.home_state ?? '')
  const [businessName, setBusinessName] = useState(profile.business_name ?? '')
  const [bio, setBio] = useState(profile.bio ?? '')
  const [preview, setPreview] = useState<string | null>(
    avatarPublicUrl(profile.avatar_path),
  )
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [clientError, setClientError] = useState<string | null>(null)

  const isFarmer = profile.role === 'farmer'
  const businessLabel = isFarmer ? 'Farm name' : 'Company or business name'

  // Free the temporary preview URL when the panel goes away.
  useEffect(() => {
    return () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    }
  }, [])

  // After a successful save, reload the server components so the card, the
  // welcome and the navigation bar show the new values.
  useEffect(() => {
    if (state === lastState.current) return

    lastState.current = state

    if (!state.message) return

    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = null
    }

    if (fileInput.current) {
      fileInput.current.value = ''
    }

    setPreview(avatarPublicUrl(profile.avatar_path))
    setRemoveAvatar(false)
    onSaved()
    router.refresh()
  }, [state, profile.avatar_path, onSaved, router])

  // When the server sends back a newly saved path, show that photo.
  useEffect(() => {
    if (!objectUrl.current) {
      setPreview(avatarPublicUrl(profile.avatar_path))
    }
  }, [profile.avatar_path])

  function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]

    setClientError(null)

    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = null
    }

    if (!file) {
      setPreview(avatarPublicUrl(profile.avatar_path))
      return
    }

    const validation = validateAvatar(file)

    if (!validation.ok) {
      setClientError(validation.error)
      event.target.value = ''
      setPreview(avatarPublicUrl(profile.avatar_path))
      return
    }

    objectUrl.current = URL.createObjectURL(file)
    setPreview(objectUrl.current)
    setRemoveAvatar(false)
    onDirty()
  }

  function handleRemovePhoto() {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = null
    }

    if (fileInput.current) {
      fileInput.current.value = ''
    }

    setPreview(null)
    setRemoveAvatar(true)
    setClientError(null)
    onDirty()
  }

  const error = clientError ?? state.error
  const fieldErrors = state.fieldErrors ?? {}

  return (
    <form
      action={formAction}
      className="form edit-profile-panel"
      encType="multipart/form-data"
      onChange={onDirty}
    >
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}

      <div className="edit-profile-panel__photo">
        {preview ? (
          <img
            className="driver-card__photo"
            src={preview}
            alt="Your profile photo"
            width={72}
            height={72}
          />
        ) : (
          <div
            className="driver-card__photo driver-card__photo--empty"
            aria-hidden="true"
          >
            {initials(displayName(fullName, email, profile.role))}
          </div>
        )}

        <div className="field">
          <label htmlFor="avatar">Photo</label>
          <input
            ref={fileInput}
            id="avatar"
            name="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhoto}
            aria-describedby="avatar-help"
          />
          <p className="meta" id="avatar-help">
            A square photo works best. JPEG, PNG or WebP, 2 MB or smaller.
          </p>

          <button
            className="button button--secondary button--small"
            type="button"
            onClick={handleRemovePhoto}
            disabled={!preview && !profile.avatar_path}
          >
            Remove photo
          </button>
          {fieldErrors.avatar ? (
            <FormMessage kind="error" compact>
              {fieldErrors.avatar}
            </FormMessage>
          ) : null}
        </div>

        {removeAvatar ? (
          <input type="hidden" name="remove_avatar" value="1" />
        ) : null}
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="edit_full_name">Name people see</label>
          <input
            id="edit_full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value)
              onDirty()
            }}
            minLength={2}
            maxLength={60}
            required
            aria-invalid={fieldErrors.full_name ? true : undefined}
            aria-describedby={
              fieldErrors.full_name ? 'edit_full_name_error' : undefined
            }
          />
          {fieldErrors.full_name ? (
            <FormMessage kind="error" compact id="edit_full_name_error">
              {fieldErrors.full_name}
            </FormMessage>
          ) : (
            <p className="meta">Between 2 and 60 characters.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor="edit_phone">Phone number</label>
          <input
            id="edit_phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value)
              onDirty()
            }}
            placeholder="+234 803 123 4567"
            required
            aria-invalid={fieldErrors.phone ? true : undefined}
            aria-describedby={
              fieldErrors.phone ? 'edit_phone_error' : 'edit_phone_help'
            }
          />
          {fieldErrors.phone ? (
            <FormMessage kind="error" compact id="edit_phone_error">
              {fieldErrors.phone}
            </FormMessage>
          ) : (
            <p className="meta" id="edit_phone_help">
              Digits, spaces, + and - only.
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="edit_home_state">Home state</label>
          <select
            id="edit_home_state"
            name="home_state"
            value={homeState}
            onChange={(event) => {
              setHomeState(event.target.value)
              onDirty()
            }}
            aria-invalid={fieldErrors.home_state ? true : undefined}
            aria-describedby={
              fieldErrors.home_state ? 'edit_home_state_error' : undefined
            }
          >
            <option value="">Not set</option>
            {NIGERIAN_STATES.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
          {fieldErrors.home_state ? (
            <FormMessage kind="error" compact id="edit_home_state_error">
              {fieldErrors.home_state}
            </FormMessage>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="edit_business_name">{businessLabel}</label>
          <input
            id="edit_business_name"
            name="business_name"
            type="text"
            value={businessName}
            onChange={(event) => {
              setBusinessName(event.target.value)
              onDirty()
            }}
            maxLength={80}
            aria-invalid={fieldErrors.business_name ? true : undefined}
            aria-describedby={
              fieldErrors.business_name ? 'edit_business_name_error' : undefined
            }
          />
          {fieldErrors.business_name ? (
            <FormMessage kind="error" compact id="edit_business_name_error">
              {fieldErrors.business_name}
            </FormMessage>
          ) : (
            <p className="meta">Optional, up to 80 characters.</p>
          )}
        </div>
      </div>

      <div className="field">
        <label htmlFor="edit_bio">Short bio</label>
        <textarea
          id="edit_bio"
          name="bio"
          rows={3}
          maxLength={200}
          value={bio}
          onChange={(event) => {
            setBio(event.target.value)
            onDirty()
          }}
          placeholder="What you grow, the trucks you run, the routes you know."
          aria-invalid={fieldErrors.bio ? true : undefined}
          aria-describedby={fieldErrors.bio ? 'edit_bio_error' : 'edit_bio_help'}
        />
        {fieldErrors.bio ? (
          <FormMessage kind="error" compact id="edit_bio_error">
            {fieldErrors.bio}
          </FormMessage>
        ) : null}
        <p className="meta" id="edit_bio_help">
          {bio.length}/200 characters
        </p>
      </div>

      <p className="edit-profile-note">
        {isFarmer
          ? 'Truck owners do not see your name, phone or photo on your requests; admins can see your name and phone when they handle a shipment. Your farm name and home state are saved to your profile but are not shown to other people yet.'
          : 'Farmers see your name, phone, photo, bio and the plate of the truck on the trip before they book, and admins can see your name and phone when they handle a shipment. Your company name and home state are saved to your profile but are not shown to other people yet.'}
      </p>

      <div>
        <p className="edit-profile-preview__title">What others will see</p>
        <ProfilePreview
          name={displayName(fullName, email, profile.role)}
          phone={phone}
          avatarUrl={preview}
          bio={bio}
          role={ROLE_LABELS[profile.role]}
          truckPlate={truckPlate}
        />
      </div>

      <div className="edit-profile-actions">
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Saving...' : 'Save profile'}
        </button>
      </div>
    </form>
  )
}
