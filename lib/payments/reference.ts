// Payment references: builds the reference of a checkout and finds the match a Paystack transaction was started for.

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Every reference of one match starts the same way.
function referencePrefix(matchId: string): string {
  return `naf-${matchId.replace(/-/g, '').slice(0, 12).toLowerCase()}-`
}

// A reference Paystack will accept: letters, digits and dashes only.
export function buildReference(matchId: string): string {
  const stamp = Date.now().toString(36)
  const noise = Math.random().toString(36).slice(2, 8)

  return `${referencePrefix(matchId)}${stamp}-${noise}`
}

// Paystack hands the metadata back as an object or as a JSON string.
function readMetadata(metadata: unknown): Record<string, unknown> | null {
  let value = metadata

  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return null
    }
  }

  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null
}

// The match a transaction was started for, or null when it is not one of ours.
//
// A farmer who presses Pay now twice has two open checkouts, and the payment
// row only remembers the newest reference. The match id in the metadata is
// how money paid through the older checkout still finds its payment. The
// reference has to carry the same match, so the two can never disagree.
export function matchIdFromTransaction(
  reference: string,
  metadata: unknown,
): string | null {
  const matchId = readMetadata(metadata)?.match_id

  if (typeof matchId !== 'string' || !UUID_PATTERN.test(matchId)) return null

  return reference.startsWith(referencePrefix(matchId)) ? matchId : null
}
