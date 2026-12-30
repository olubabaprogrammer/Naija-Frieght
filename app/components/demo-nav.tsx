// Landing-style navigation for the public demo page, matching the marketing site.

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

export function DemoNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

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
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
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
    setOpen(false)
  }

  return (
    <header className="demo-nav" ref={headerRef}>
      <a className="skip-link" href="#demo-content">
        Skip to content
      </a>

      <Link className="demo-nav__brand" href="/" aria-label="Naija Freight, home">
        <svg
          className="demo-nav__mark"
          viewBox="0 0 38 38"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="19" cy="19" r="16" />
          <circle cx="19" cy="19" r="10" />
          <circle cx="19" cy="19" r="4" />
          <path d="M19 0v10M19 28v10M0 19h10M28 19h10" />
        </svg>
        <span>
          NAIJA <span className="brand-title-accent">Freight</span>
        </span>
      </Link>

      <span className="demo-nav__caption mono">
        EVERY LOAD
        <br />
        FINDS ITS TRUCK
      </span>

      <nav className="demo-nav__desktop" aria-label="Primary">
        <Link className="demo-nav__link" href="/">
          Why we built this
        </Link>
        <Link className="demo-nav__link" href="/login">
          Log in
        </Link>
        <Link className="demo-nav__link" href="/signup">
          Sign up
        </Link>
        <Link className="demo-nav__cta" href="/demo">
          Try the demo
        </Link>
      </nav>

      <button
        ref={toggleRef}
        className="demo-nav__toggle"
        type="button"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
      </button>

      <nav
        className="demo-nav__panel"
        id={panelId}
        ref={panelRef}
        aria-label="Mobile navigation"
        hidden={!open}
      >
        <Link href="/" onClick={closeMenu}>
          Why we built this
        </Link>
        <Link href="/login" onClick={closeMenu}>
          Log in
        </Link>
        <Link href="/signup" onClick={closeMenu}>
          Sign up
        </Link>
        <Link href="/demo" onClick={closeMenu}>
          Try the demo
        </Link>
      </nav>
    </header>
  )
}
