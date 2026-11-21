// Server action for the signed-in user's profile: the profile tab of the Edit
// profile modal (name, phone, home state, business name, bio and photo).

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { AVATAR_BUCKET } from '@/lib/avatar/constants'
import {
  avatarExtensionForType,
  buildAvatarPath,
} from '@/lib/avatar/path'
import { validateAvatar } from '@/lib/avatar/validate'
import { requireProfile } from '@/lib/dashboard'
import { validateProfile } from '@/lib/profile/validate'
import { createClient } from '@/lib/supabase/server'

function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return typeof value === 'object' && value !== null && 'arrayBuffer' in value
}

function isMissingBucketError(message: string): boolean {
  const text = message.toLowerCase()

  return (
    text.includes('bucket not found') || text.includes('bucket does not exist')
  )
}

export async function updateProfileDetails(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // The signed-in user is read from the session on the server. The row that
  // is written is always their own profile.
  const { user, profile } = await requireProfile()
  const supabase = await createClient()

  const validation = validateProfile({
    full_name: String(formData.get('full_name') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    bio: String(formData.get('bio') ?? ''),
    business_name: String(formData.get('business_name') ?? ''),
    home_state: String(formData.get('home_state') ?? ''),
  })

  if (!validation.ok) {
    return {
      error: 'Please fix the fields below.',
      fieldErrors: validation.errors,
    }
  }

  const value = validation.value

  const updates: {
    full_name: string
    phone: string
    bio: string | null
    business_name: string | null
    home_state: string | null
    avatar_path?: string | null
  } = {
    full_name: value.full_name,
    phone: value.phone,
    bio: value.bio || null,
    business_name: value.business_name || null,
    home_state: value.home_state,
  }

  const removeAvatar = String(formData.get('remove_avatar') ?? '') === '1'
  const previousPath = profile.avatar_path ?? null
  const avatar = formData.get('avatar')

  let uploadedPath: string | null = null

  if (isUploadedFile(avatar) && avatar.size > 0) {
    const avatarValidation = validateAvatar(avatar)

    if (!avatarValidation.ok) {
      return {
        error: avatarValidation.error,
        fieldErrors: { avatar: avatarValidation.error },
      }
    }

    const extension = avatarExtensionForType(avatar.type)
    const path = buildAvatarPath(user.id, extension)

    // The storage policy only allows the user's own folder. Refuse anything
    // that does not begin with the user's id before it is saved.
    if (!path.startsWith(`${user.id}/`)) {
      return { error: 'The photo path is not in your own folder.' }
    }

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(path, avatar, {
        contentType: avatar.type,
        upsert: false,
      })

    if (uploadError) {
      // The developer needs the real storage error; the user only needs to
      // know that the bucket is missing, which an admin must fix.
      if (isMissingBucketError(uploadError.message)) {
        console.error(
          'Avatar upload failed: the storage bucket is missing.',
          uploadError,
        )

        return { error: 'Photo storage is not set up yet.' }
      }

      console.error('Avatar upload failed.', uploadError)

      return {
        error: `The photo could not be uploaded. ${uploadError.message}`,
      }
    }

    uploadedPath = path
    updates.avatar_path = path
  } else if (removeAvatar) {
    updates.avatar_path = null
  }

  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', user.id)

  if (error) {
    // The profile was not saved, so the new file must not be left behind.
    if (uploadedPath) {
      await supabase.storage.from(AVATAR_BUCKET).remove([uploadedPath])
    }

    return {
      error: databaseErrorMessage(error, {
        table: 'profiles',
        action: 'update',
      }),
    }
  }

  // The previous photo is no longer referenced, so remove it. A missing file
  // or a value from the old URL column is not an error to the user.
  if (
    (uploadedPath || removeAvatar) &&
    previousPath &&
    previousPath !== uploadedPath
  ) {
    await supabase.storage.from(AVATAR_BUCKET).remove([previousPath])
  }

  revalidatePath('/', 'layout')
  revalidatePath('/farmer')
  revalidatePath('/truck-owner')

  return { error: null, message: 'Your profile was saved.' }
}
