// Logout button: submits the logout server action and returns the user to /login.

import { logout } from '@/lib/auth/actions'

export function LogoutButton() {
  return (
    <form action={logout}>
      <button className="button button--secondary button--small" type="submit">
        Log out
      </button>
    </form>
  )
}
