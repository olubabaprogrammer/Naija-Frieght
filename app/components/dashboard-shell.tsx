// Shared dashboard layout: the greeting header, an icon sidebar on wide screens
// and a drawer menu on small screens. Farmer, truck owner and marketplace all
// use this one shell.

'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ArrowLeftRight,
  Gauge,
  Inbox,
  MapPin,
  Menu,
  Package,
  Route,
  Truck,
  X,
  type LucideIcon,
} from 'lucide-react'

export type DashboardSection = {
  label: string
  href: string
}

type DashboardShellProps = {
  name: string
  title: string
  subtitle?: string
  sections: DashboardSection[]
  children: React.ReactNode
}

// One icon per real dashboard section. The icons are decorative; the label
// carries the meaning.
const SECTION_ICONS: Record<string, LucideIcon> = {
  '/farmer': Gauge,
  '/truck-owner': Gauge,
  '/farmer/loads': Package,
  '/truck-owner/trucks': Truck,
  '/truck-owner/trips': Route,
  '/farmer/requests': Inbox,
  '/truck-owner/requests': Inbox,
  '/farmer/shipments': MapPin,
  '/truck-owner/shipments': MapPin,
  '/marketplace': ArrowLeftRight,
  '/marketplace/trucks': Truck,
  '/marketplace/loads': Package,
}

// The fade-up plays once per full page load, not on every section change.
let hasAnimatedShell = false

// The overview is only active on its own page; every other section stays
// active on its detail pages too.
function isActiveSection(href: string, pathname: string): boolean {
  if (href === '/farmer' || href === '/truck-owner') {
    return pathname === href
  }

  return pathname === href || pathname.startsWith(`${href}/`)
}

function NavLinks({
  sections,
  pathname,
  onNavigate,
}: {
  sections: DashboardSection[]
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <>
      {sections.map((section) => {
        const Icon = SECTION_ICONS[section.href]

        return (
          <Link
            className="dashboard-shell__nav-link"
            key={section.href}
            href={section.href}
            aria-current={
              isActiveSection(section.href, pathname) ? 'page' : undefined
            }
            onClick={onNavigate}
          >
            {Icon ? (
              <Icon
                className="dashboard-shell__nav-icon"
                aria-hidden="true"
                size={18}
                strokeWidth={1.75}
              />
            ) : null}
            <span className="dashboard-shell__nav-label">{section.label}</span>
          </Link>
        )
      })}
    </>
  )
}

export function DashboardShell({
  name,
  title,
  subtitle,
  sections,
  children,
}: DashboardShellProps) {
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [animateEntry] = useState(() => !hasAnimatedShell)
  const drawerRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    hasAnimatedShell = true
  }, [])

  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  useEffect(() => {
    const dialog = drawerRef.current

    if (!dialog) return

    if (drawerOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [drawerOpen])

  return (
    <div
      className={`dashboard-shell${
        animateEntry ? ' dashboard-shell--enter' : ''
      }`}
    >
      <div className="dashboard-shell__inner">
        <header className="dashboard-shell__header">
          <div className="dashboard-shell__header-main">
            <p className="dashboard-shell__eyebrow">{title}</p>
            <p className="dashboard-shell__greeting">Welcome back,</p>
            <h1 className="dashboard-shell__name">{name}</h1>
            {subtitle ? (
              <p className="dashboard-shell__subtitle">{subtitle}</p>
            ) : null}
          </div>

          <button
            className="dashboard-shell__menu-button"
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            aria-controls="dashboard-drawer"
          >
            <Menu aria-hidden="true" size={20} strokeWidth={1.75} />
            <span>Menu</span>
          </button>
        </header>

        <div className="dashboard-shell__layout">
          <aside className="dashboard-shell__sidebar">
            <nav
              aria-label="Dashboard sections"
              className="dashboard-shell__nav"
            >
              <NavLinks sections={sections} pathname={pathname} />
            </nav>
          </aside>

          <div className="dashboard-shell__content">{children}</div>
        </div>
      </div>

      <dialog
        ref={drawerRef}
        id="dashboard-drawer"
        className="dashboard-shell__drawer"
        aria-label="Dashboard menu"
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className="dashboard-shell__drawer-inner">
          <div className="dashboard-shell__drawer-head">
            <p className="dashboard-shell__drawer-title">{title}</p>
            <button
              className="dashboard-shell__drawer-close"
              type="button"
              onClick={() => drawerRef.current?.close()}
              aria-label="Close dashboard menu"
            >
              <X aria-hidden="true" size={20} strokeWidth={1.75} />
            </button>
          </div>

          <nav
            aria-label="Dashboard sections"
            className="dashboard-shell__nav dashboard-shell__nav--drawer"
          >
            <NavLinks
              sections={sections}
              pathname={pathname}
              onNavigate={() => drawerRef.current?.close()}
            />
          </nav>
        </div>
      </dialog>
    </div>
  )
}
