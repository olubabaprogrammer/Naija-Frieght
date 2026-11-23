// A shared success or error message: an icon, the text and a live region so
// screen readers announce it. Long server messages wrap inside their card.

import type { ReactNode } from 'react'

export type MessageKind = 'error' | 'success' | 'warning' | 'info'

const ICONS: Record<MessageKind, string> = {
  error: '✕',
  success: '✓',
  warning: '!',
  info: 'i',
}

export function FormMessage({
  kind,
  children,
  id,
  compact = false,
}: {
  kind: MessageKind
  children: ReactNode
  id?: string
  compact?: boolean
}) {
  const role = kind === 'error' ? 'alert' : 'status'

  return (
    <div
      className={`form-message form-message--${kind}${
        compact ? ' form-message--compact' : ''
      }`}
      id={id}
      role={role}
    >
      <span className="form-message__icon" aria-hidden="true">
        {ICONS[kind]}
      </span>
      <span className="form-message__text">{children}</span>
    </div>
  )
}
