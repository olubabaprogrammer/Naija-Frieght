// Client side of the shared navigation: the mobile menu button and its dropdown panel.

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { logout } from '@/lib/auth/actions'
import { isActiveNavLink, type NavItem } from '@/lib/nav/links'

type NavUser = {
  name: string | null
  avatarUrl: string | null
  initials: string
}

type SiteNavMenuProps = {
  brandHref: string
  items: NavItem[]
  user?: NavUser | null
}

export function SiteNavMenu({ brandHref, items, user }: SiteNavMenuProps) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const navRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // Close the menu when the route changes, and keep the focus sensible if it
  // was on a link that is now hidden.
  useEffect(() => {
    if (panelRef.current?.contains(document.activeElement)) {
      toggleRef.current?.focus()
    }

    setOpen(false)
  }, [pathname])

  // While the menu is open: move the focus into it, close on Escape or a click
  // outside, and close on Escape with the focus back on the menu button.
  useEffect(() => {
    if (!open) return

    panelRef.current?.querySelector<HTMLElement>('a, button')?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        if (panelRef.current?.contains(document.activeElement)) {
          toggleRef.current?.focus()
        }

        setOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  function closeMenu() {
    if (panelRef.current?.contains(document.activeElement)) {
      toggleRef.current?.focus()
    }

    setOpen(false)
  }

  function renderItems(listClassName: string) {
    return (
      <ul className={listClassName}>
        {items.map((item) => {
          const isPrimary =
            item.type === 'link' &&
            (item.label === 'Sign up' ||
              item.label === 'Dashboard' ||
              item.label === 'Admin')

          return (
            <li key={item.type === 'logout' ? 'logout' : item.href}>
              {item.type === 'logout' ? (
                <form action={logout}>
                  <button
                    className="site-nav__logout"
                    type="submit"
                    onClick={closeMenu}
                  >
                    {item.label}
                  </button>
                </form>
              ) : (
                <Link
                  className={
                    isPrimary
                      ? 'site-nav__link site-nav__link--primary'
                      : 'site-nav__link'
                  }
                  href={item.href}
                  aria-current={
                    isActiveNavLink(item.href, pathname) ? 'page' : undefined
                  }
                  onClick={closeMenu}
                >
                  {item.label}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  // The demo and auth pages render their own landing-style navigation instead of this bar.
  if (pathname === '/demo' || pathname === '/login' || pathname === '/signup') {
    return null
  }

  return (
    <header className="site-nav" ref={navRef}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <div className="site-nav__bar">
        <Link className="site-nav__brand" href={brandHref}>
          Naija <span className="brand-title-accent">Freight</span>
        </Link>

        <button
          ref={toggleRef}
          className="site-nav__toggle"
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="site-nav__toggle-icon" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>

        <nav className="site-nav__desktop" aria-label="Main">
          {renderItems('site-nav__links')}
        </nav>

        {user ? (
          <div className="site-nav__user">
            {user.avatarUrl ? (
              <img
                className="site-nav__avatar"
                src={user.avatarUrl}
                alt={`Photo of ${user.name ?? 'your account'}`}
                width={32}
                height={32}
              />
            ) : (
              <span
                className="site-nav__avatar site-nav__avatar--empty"
                aria-hidden="true"
              >
                {user.initials}
              </span>
            )}
            <span className="site-nav__user-name">
              {user.name ?? 'Account'}
            </span>
          </div>
        ) : null}
      </div>

      <div
        className="site-nav__panel"
        id={panelId}
        ref={panelRef}
        hidden={!open}
      >
        <nav aria-label="Mobile">
          {renderItems('site-nav__panel-links')}
        </nav>
      </div>
    </header>
  )
}
