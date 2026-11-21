// Shared dashboard layout: a title row, a section sidebar and the main content area, with the sidebar becoming a scrollable tab bar on small screens.

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type DashboardSection = {
  label: string
  href: string
}

type DashboardShellProps = {
  title: string
  subtitle?: string
  sections: DashboardSection[]
  children: React.ReactNode
}

// The overview is only active on its own page; every other section stays
// active on its detail pages too.
function isActiveSection(href: string, pathname: string): boolean {
  if (href === '/farmer' || href === '/truck-owner') {
    return pathname === href
  }

  return pathname === href || pathname.startsWith(`${href}/`)
}

export function DashboardShell({
  title,
  subtitle,
  sections,
  children,
}: DashboardShellProps) {
  const pathname = usePathname()

  return (
    <div className="dashboard-shell">
      <header className="dashboard-shell__header">
        <div>
          <h1>{title}</h1>
          {subtitle ? <p className="subtitle">{subtitle}</p> : null}
        </div>
      </header>

      <div className="dashboard-shell__layout">
        <aside className="dashboard-shell__sidebar">
          <nav aria-label="Dashboard sections" className="dashboard-shell__nav">
            {sections.map((section) => (
              <Link
                className="dashboard-shell__nav-link"
                key={section.href}
                href={section.href}
                aria-current={
                  isActiveSection(section.href, pathname) ? 'page' : undefined
                }
              >
                {section.label}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="dashboard-shell__content">{children}</div>
      </div>
    </div>
  )
}
