// Route protection for the whole app (Next.js 16 proxy, formerly middleware):
// keeps signed-out visitors on the auth pages, sends signed-in users to
// /dashboard instead of /login or /signup and keeps the admin area for the
// admins only.

import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'

const PUBLIC_ROUTES = ['/login', '/signup']

// The Paystack webhook is called by Paystack, not by a signed-in user, so it
// has to be reachable without a session. It checks the signature of every
// event itself. The notifications route is called by a scheduler and checks
// its own secret.
const PUBLIC_API_ROUTES = [
  '/api/paystack/webhook',
  '/api/landing-session',
  '/api/notifications/send',
]

// The payment callback is reached from Paystack. It has to work without a
// session, but a signed-in farmer is not sent away from it either, so it is
// kept out of the list above.
//
// The demo is here as well: it shows sample data and saves nothing, so
// anybody may open it, signed in or not. The static landing assets under
// /landing/* are also open to everyone.
const OPEN_ROUTES = ['/payments/callback', '/demo', '/landing']

// The landing page is public to everybody, signed in or not.
const LANDING_ROUTE = '/'

// Build a redirect that keeps the cookies updateSession just wrote (a
// refreshed session, or the removal of a stale one). A plain
// NextResponse.redirect() would drop them.
function redirectTo(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''

  const redirect = NextResponse.redirect(url)

  response.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie)
  })

  return redirect
}

export async function proxy(request: NextRequest) {
  const { supabase, user, response } = await updateSession(request)
  const { pathname } = request.nextUrl

  const isPublicRoute = PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )

  const isPublicApiRoute = PUBLIC_API_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )

  const isOpenRoute = OPEN_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )

  const isLandingRoute = pathname === LANDING_ROUTE

  if (
    !user &&
    !isPublicRoute &&
    !isPublicApiRoute &&
    !isOpenRoute &&
    !isLandingRoute
  ) {
    return redirectTo(request, response, '/login')
  }

  // The admin area is for the admins only. The check runs here, on the
  // server, on every request below /admin, so nobody else ever reaches the
  // pages of the admin area.
  if (user && supabase && (pathname === '/admin' || pathname.startsWith('/admin/'))) {
    const { data: admin } = await supabase.rpc('is_admin')

    if (!admin) {
      return redirectTo(request, response, '/dashboard')
    }
  }

  if (user && supabase && isPublicRoute) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()

    if (!profile) {
      return response
    }

    return redirectTo(request, response, '/dashboard')
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|css|js|map)$).*)',
  ],
}
