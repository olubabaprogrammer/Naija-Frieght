// Pure navigation rules: which links the shared site bar shows for each viewer.

export type NavRole = 'farmer' | 'truck_owner'

export type NavState = {
  hasUser: boolean
  role: NavRole | null
  isAdmin: boolean
}

export type NavLink = {
  type: 'link'
  label: string
  href: string
}

export type NavLogout = {
  type: 'logout'
  label: 'Log out'
}

export type NavItem = NavLink | NavLogout

const HOME_LINK: NavLink = {
  type: 'link',
  label: 'Home',
  href: '/',
}

const DEMO_LINK: NavLink = {
  type: 'link',
  label: 'Try the demo',
  href: '/demo',
}

const MARKETPLACE_LINK: NavLink = {
  type: 'link',
  label: 'Marketplace',
  href: '/marketplace',
}

const LOGOUT_ITEM: NavLogout = {
  type: 'logout',
  label: 'Log out',
}

export function navLinks(state: NavState): NavItem[] {
  if (!state.hasUser) {
    return [
      HOME_LINK,
      DEMO_LINK,
      { type: 'link', label: 'Log in', href: '/login' },
      { type: 'link', label: 'Sign up', href: '/signup' },
    ]
  }

  if (state.isAdmin) {
    return [
      HOME_LINK,
      { type: 'link', label: 'Admin', href: '/admin' },
      { type: 'link', label: 'Shipments', href: '/admin/shipments' },
      { type: 'link', label: 'Disputes', href: '/admin/disputes' },
      { type: 'link', label: 'Log', href: '/admin/log' },
      DEMO_LINK,
      LOGOUT_ITEM,
    ]
  }

  if (state.role === 'farmer') {
    return [
      HOME_LINK,
      { type: 'link', label: 'Dashboard', href: '/farmer' },
      MARKETPLACE_LINK,
      DEMO_LINK,
      LOGOUT_ITEM,
    ]
  }

  if (state.role === 'truck_owner') {
    return [
      HOME_LINK,
      { type: 'link', label: 'Dashboard', href: '/truck-owner' },
      MARKETPLACE_LINK,
      DEMO_LINK,
      LOGOUT_ITEM,
    ]
  }

  // A signed-in user without a profile row cannot open a dashboard, but they
  // must still be able to go home and log out.
  return [HOME_LINK, DEMO_LINK, LOGOUT_ITEM]
}

export function isActiveNavLink(href: string, pathname: string): boolean {
  if (href === '/' || href === '/admin') {
    return pathname === href
  }

  return pathname === href || pathname.startsWith(`${href}/`)
}
