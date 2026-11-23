// A submit button that disables itself and says "Saving..." while its form is
// pending, so a double click cannot post the same row twice.

'use client'

import { useFormStatus } from 'react-dom'

export function PendingSubmitButton({
  idleLabel,
  pendingLabel = 'Saving...',
  className = 'button',
}: {
  idleLabel: string
  pendingLabel?: string
  className?: string
}) {
  const { pending } = useFormStatus()

  return (
    <button
      className={className}
      type="submit"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  )
}
