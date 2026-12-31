// The name and the phone of the other party of an accepted shipment, with a
// call button. Only shown after the match is accepted.

import type { CounterpartyContact } from '@/lib/queries/marketplace'

export function ContactLine({
  contact,
  roleLabel,
}: {
  contact: CounterpartyContact
  roleLabel: string
}) {
  return (
    <div className="contact-line">
      <p className="meta">
        <strong className="label-caps">{roleLabel}:</strong> {contact.name?.trim() || 'Name not given'}
      </p>

      {contact.phone ? (
        <a
          className="button button--secondary button--small"
          href={`tel:${contact.phone.replace(/[^+0-9]/g, '')}`}
        >
          Call {contact.phone}
        </a>
      ) : (
        <p className="meta">No phone number given yet.</p>
      )}
    </div>
  )
}
