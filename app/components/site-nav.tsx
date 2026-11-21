// Shared site navigation: reads the session and role, then renders the bar on every page.

import { isAdmin } from '@/lib/admin/access'
import { getCurrentProfile } from '@/lib/auth/session'
import { avatarPublicUrl, initials } from '@/lib/avatar/path'
import { navLinks, type NavRole } from '@/lib/nav/links'
import { displayName } from '@/lib/profile/display-name'
import { SiteNavMenu } from './site-nav-menu'

type NavProfile = {
  full_name?: string | null
  avatar_path?: string | null
}

export async function SiteNav() {
  const { user, profile } = await getCurrentProfile()

  const role: NavRole | null =
    profile?.role === 'farmer' || profile?.role === 'truck_owner'
      ? profile.role
      : null

  const admin = user && profile ? await isAdmin() : false
  const navProfile = profile as NavProfile | null
  const name = user
    ? displayName(navProfile?.full_name, user.email, role)
    : null

  return (
    <SiteNavMenu
      brandHref="/"
      items={navLinks({ hasUser: Boolean(user), role, isAdmin: admin })}
      user={
        user
          ? {
              name,
              avatarUrl: avatarPublicUrl(navProfile?.avatar_path),
              initials: initials(name),
            }
          : null
      }
    />
  )
}
