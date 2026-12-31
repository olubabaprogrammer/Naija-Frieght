// Landing-style navigation for the login and signup pages: the marketing
// masthead, the mobile menu and the "Why we built this" / "How it works" dialogs.

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

type DialogKey = 'mission' | 'notes'

const DIALOGS: Record<
  DialogKey,
  { eyebrow: string; title: ReactNode; content: ReactNode }
> = {
  mission: {
    eyebrow: 'WHY WE BUILT THIS',
    title: (
      <>
        To find a truck for your harvest,
        <br />
        To find a load for your truck.
      </>
    ),
    content: (
      <>
        <p>
          Farmers often struggle to find a truck at a fair price while trucks
          leave with empty space. Naija Freight is a concept for putting the
          two together.
        </p>
        <p>
          A farmer posts a load. A truck owner posts a trip. The app checks the
          fit, shares the price fairly between everyone on the truck, holds the
          payment until delivery is confirmed, and shows each stage of the
          trip.
        </p>
        <p className="fine-print">
          Naija Freight is an independent portfolio project. The routes, loads
          and figures in the match room are illustrative. Payments run in test
          mode and no real money moves.
        </p>
      </>
    ),
  },
  notes: {
    eyebrow: 'HOW IT WORKS',
    title: (
      <>
        Three steps,
        <br />
        one delivery.
      </>
    ),
    content: (
      <>
        <h3>01 / Post</h3>
        <p>
          Farmers post a load with its type, weight, route and deadline. Truck
          owners post a trip with the space they have.
        </p>
        <h3>02 / Match</h3>
        <p>
          The app checks load type, space, route, deadline and mixing rules,
          then shows each farmer their share of the price.
        </p>
        <h3>03 / Deliver and get paid</h3>
        <p>
          The farmer pays, the money is held, and it is released when delivery
          is confirmed. Each stage of the trip is tracked.
        </p>
        <p className="fine-print">
          The match room uses example data. Try the full demo or create an
          account to use the real app.
        </p>
      </>
    ),
  },
}

export function AuthNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [dialogKey, setDialogKey] = useState<DialogKey | null>(null)
  const panelId = useId()
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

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

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) return

    if (dialogKey) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [dialogKey])

  useEffect(() => {
    if (!dialogKey) return

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previous
    }
  }, [dialogKey])

  function closeMenu(restoreFocus = false) {
    setOpen(false)

    if (restoreFocus) toggleRef.current?.focus()
  }

  function openDialog(key: DialogKey) {
    closeMenu()
    setDialogKey(key)
  }

  function closeDialog() {
    setDialogKey(null)
  }

  const dialog = dialogKey ? DIALOGS[dialogKey] : null

  return (
    <>
      <header className="demo-nav demo-nav--auth" ref={headerRef}>
        <a className="skip-link" href="#auth-content">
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
          <button
            className="demo-nav__link"
            type="button"
            onClick={() => openDialog('mission')}
          >
            Why we built this
          </button>
          <Link
            className="demo-nav__link"
            href="/login"
            aria-current={pathname === '/login' ? 'page' : undefined}
          >
            Log in
          </Link>
          <Link
            className="demo-nav__link"
            href="/signup"
            aria-current={pathname === '/signup' ? 'page' : undefined}
          >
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
          <button type="button" onClick={() => openDialog('mission')}>
            Why we built this
          </button>
          <button type="button" onClick={() => openDialog('notes')}>
            How it works
          </button>
          <Link href="/login" onClick={() => closeMenu()}>
            Log in
          </Link>
          <Link href="/signup" onClick={() => closeMenu()}>
            Sign up
          </Link>
          <Link href="/demo" onClick={() => closeMenu()}>
            Try the demo
          </Link>
        </nav>
      </header>

      <dialog
        ref={dialogRef}
        className="auth-dialog"
        aria-labelledby="auth-dialog-title"
        onClose={closeDialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog()
        }}
      >
        {dialog ? (
          <div className="auth-dialog__inner">
            <button
              className="auth-dialog__close"
              type="button"
              aria-label="Close dialog"
              onClick={closeDialog}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 6 12 12M6 18 18 6" />
              </svg>
            </button>
            <p className="auth-dialog__eyebrow">{dialog.eyebrow}</p>
            <h2 className="auth-dialog__title" id="auth-dialog-title">
              {dialog.title}
            </h2>
            <div className="auth-dialog__content">{dialog.content}</div>
            <Link
              className="auth-dialog__action"
              href="/demo"
              onClick={closeDialog}
            >
              See the fit check
            </Link>
          </div>
        ) : null}
      </dialog>
    </>
  )
}
