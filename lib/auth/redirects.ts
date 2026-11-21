// Pure redirect decisions for the dashboard. Kept free of Next.js and
// Supabase imports so the rules can be tested directly.

export type ProfileRole = 'farmer' | 'truck_owner'

export type DashboardState = {
  hasUser: boolean
  hasProfile: boolean
  isAdmin: boolean
  role: ProfileRole | null
}

export type DashboardRedirect =
  | '/login'
  | '/admin'
  | '/farmer'
  | '/truck-owner'

// A null target means "do not redirect": the dashboard renders the
// profile-missing message instead. A logged-in user without a profile must
// not be sent to /login, because the proxy sends logged-in users on /login
// straight back to /dashboard.
export function dashboardRedirect(
  state: DashboardState,
): DashboardRedirect | null {
  if (!state.hasUser) return '/login'
  if (!state.hasProfile) return null
  if (state.isAdmin) return '/admin'

  return state.role === 'truck_owner' ? '/truck-owner' : '/farmer'
}
