// Small formatting helpers for the dates and numbers shown on the dashboards.

// Every time is shown as Nigerian time, wherever the server runs.
const TIME_ZONE = 'Africa/Lagos'

export function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(date)
}

export function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeZone: TIME_ZONE,
  }).format(date)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-NG').format(value)
}

// Formats a naira amount for the screen, e.g. 12500.5 becomes "₦12,500.50".
export function formatNaira(amount: number | string | null | undefined): string {
  const value = Number(amount)

  if (!Number.isFinite(value)) return '₦0.00'

  return `₦${new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`
}

// Formats an amount held in kobo, the unit Paystack charges in.
export function formatKobo(kobo: number | string | null | undefined): string {
  const value = Number(kobo)

  if (!Number.isFinite(value)) return '₦0.00'

  return formatNaira(value / 100)
}

// A short relative time for the marketplace cards: "in 2 days", "3 hours
// ago", "now". The exact date is still shown next to it on the cards.
export function formatRelativeTime(
  value: string,
  now: number = Date.now(),
): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  const difference = date.getTime() - now
  const distance = Math.abs(difference)

  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour
  const month = 30 * day

  if (distance < minute) return 'now'

  let text: string

  if (distance < hour) {
    text = `${Math.round(distance / minute)} minutes`
  } else if (distance < day) {
    text = `${Math.round(distance / hour)} hours`
  } else if (distance < month) {
    const days = Math.round(distance / day)
    text = `${days} ${days === 1 ? 'day' : 'days'}`
  } else {
    const months = Math.round(distance / month)
    text = `${months} ${months === 1 ? 'month' : 'months'}`
  }

  return difference >= 0 ? `in ${text}` : `${text} ago`
}
