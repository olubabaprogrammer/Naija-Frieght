// Tests for the pure dashboard redirect rules: each session case must end at
// a page that renders, never in a /dashboard <-> /login loop.

import { describe, expect, it } from 'vitest'
import { dashboardRedirect } from './redirects'

const base = {
  hasUser: true,
  hasProfile: true,
  isAdmin: false,
  role: 'farmer' as const,
}

describe('dashboardRedirect', () => {
  it('sends a logged-out visitor to the login page', () => {
    expect(
      dashboardRedirect({ ...base, hasUser: false, hasProfile: false }),
    ).toBe('/login')
  })

  it('sends a farmer with a profile to the farmer dashboard', () => {
    expect(dashboardRedirect(base)).toBe('/farmer')
  })

  it('sends a truck owner with a profile to the truck-owner dashboard', () => {
    expect(dashboardRedirect({ ...base, role: 'truck_owner' })).toBe(
      '/truck-owner',
    )
  })

  it('sends an admin with a profile to the admin area', () => {
    expect(dashboardRedirect({ ...base, isAdmin: true })).toBe('/admin')
  })

  it('does not redirect a logged-in user without a profile row', () => {
    expect(dashboardRedirect({ ...base, hasProfile: false })).toBeNull()
  })

  it('does not redirect a logged-in admin without a profile row', () => {
    expect(
      dashboardRedirect({ ...base, hasProfile: false, isAdmin: true }),
    ).toBeNull()
  })
})
