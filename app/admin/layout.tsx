// The layout of the admin area: the guard that keeps the pages to admins.

import { requireAdmin } from '@/lib/admin/access'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // The check runs on the server on every request below /admin, so a user
  // who is not an admin never gets the pages.
  await requireAdmin()

  return (
    <main className="page page--wide">
      <header className="page-header">
        <div>
          <h1>Admin</h1>
          <p className="subtitle">Naija Freight operations</p>
        </div>
      </header>

      {children}
    </main>
  )
}
