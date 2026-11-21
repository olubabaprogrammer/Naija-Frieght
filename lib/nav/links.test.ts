// Tests for the pure navigation link rules of the shared site bar.

import { describe, expect, it } from 'vitest'
import { isActiveNavLink, navLinks, type NavState } from './links'

const loggedOut: NavState = { hasUser: false, role: null, isAdmin: false }
const farmer: NavState = { hasUser: true, role: 'farmer', isAdmin: false }
const truckOwner: NavState = {
  hasUser: true,
  role: 'truck_owner',
  isAdmin: false,
}
const admin: NavState = { hasUser: true, role: 'farmer', isAdmin: true }
const noProfile: NavState = { hasUser: true, role: null, isAdmin: false }

function labels(state: NavState): string[] {
  return navLinks(state).map((item) => item.label)
}

function hrefs(state: NavState): string[] {
  return navLinks(state)
    .filter((item) => item.type === 'link')
    .map((item) => item.href)
}

describe('navLinks', () => {
  it('shows the public links to a logged-out visitor', () => {
    expect(navLinks(loggedOut)).toEqual([
      { type: 'link', label: 'Home', href: '/' },
      { type: 'link', label: 'Try the demo', href: '/demo' },
      { type: 'link', label: 'Log in', href: '/login' },
      { type: 'link', label: 'Sign up', href: '/signup' },
    ])
  })

  it('shows the farmer dashboard, the marketplace and the logout to a farmer', () => {
    expect(navLinks(farmer)).toEqual([
      { type: 'link', label: 'Home', href: '/' },
      { type: 'link', label: 'Dashboard', href: '/farmer' },
      { type: 'link', label: 'Marketplace', href: '/marketplace' },
      { type: 'link', label: 'Try the demo', href: '/demo' },
      { type: 'logout', label: 'Log out' },
    ])
  })

  it('shows the truck owner dashboard, the marketplace and the logout to a truck owner', () => {
    expect(navLinks(truckOwner)).toEqual([
      { type: 'link', label: 'Home', href: '/' },
      { type: 'link', label: 'Dashboard', href: '/truck-owner' },
      { type: 'link', label: 'Marketplace', href: '/marketplace' },
      { type: 'link', label: 'Try the demo', href: '/demo' },
      { type: 'logout', label: 'Log out' },
    ])
  })

  it('shows the admin sub-navigation and the logout to an admin', () => {
    expect(navLinks(admin)).toEqual([
      { type: 'link', label: 'Home', href: '/' },
      { type: 'link', label: 'Admin', href: '/admin' },
      { type: 'link', label: 'Shipments', href: '/admin/shipments' },
      { type: 'link', label: 'Disputes', href: '/admin/disputes' },
      { type: 'link', label: 'Log', href: '/admin/log' },
      { type: 'link', label: 'Try the demo', href: '/demo' },
      { type: 'logout', label: 'Log out' },
    ])
  })

  it('lets an admin win over their farmer or truck owner role', () => {
    expect(labels({ hasUser: true, role: 'truck_owner', isAdmin: true })).toEqual(
      labels(admin),
    )
  })

  it('never shows Log in or Sign up to a logged-in user', () => {
    for (const state of [farmer, truckOwner, admin, noProfile]) {
      const text = labels(state).join(' ')
      expect(text).not.toContain('Log in')
      expect(text).not.toContain('Sign up')
    }
  })

  it('keeps the home link and the logout for a signed-in user without a profile row', () => {
    expect(labels(noProfile)).toEqual(['Home', 'Try the demo', 'Log out'])
    expect(hrefs(noProfile)).toEqual(['/', '/demo'])
  })

  it('shows the marketplace to the two marketplace roles only', () => {
    expect(hrefs(farmer)).toContain('/marketplace')
    expect(hrefs(truckOwner)).toContain('/marketplace')
    expect(hrefs(loggedOut)).not.toContain('/marketplace')
    expect(hrefs(admin)).not.toContain('/marketplace')
    expect(hrefs(noProfile)).not.toContain('/marketplace')
  })
})

describe('isActiveNavLink', () => {
  it('marks the exact page as current', () => {
    expect(isActiveNavLink('/farmer', '/farmer')).toBe(true)
    expect(isActiveNavLink('/', '/')).toBe(true)
    expect(isActiveNavLink('/admin', '/admin')).toBe(true)
  })

  it('keeps a section current on its detail pages', () => {
    expect(isActiveNavLink('/admin/shipments', '/admin/shipments/abc')).toBe(true)
    expect(isActiveNavLink('/farmer', '/farmer/loads/abc')).toBe(true)
  })

  it('does not mark a different page as current', () => {
    expect(isActiveNavLink('/admin', '/admin/shipments')).toBe(false)
    expect(isActiveNavLink('/farmer', '/truck-owner')).toBe(false)
  })
})
