// Mounts its children only when the slot approaches the viewport.

'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

type LazyMountProps = {
  children: ReactNode
  placeholder: ReactNode
  className?: string
  rootMargin?: string
}

export function LazyMount({
  children,
  placeholder,
  className,
  rootMargin = '480px 0px',
}: LazyMountProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    if (mounted) return

    const element = ref.current
    if (!element) return

    if (typeof IntersectionObserver === 'undefined') {
      setMounted(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true)
          observer.disconnect()
        }
      },
      { rootMargin },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [mounted, rootMargin])

  return (
    <div className={className} ref={ref}>
      {mounted ? children : placeholder}
    </div>
  )
}
