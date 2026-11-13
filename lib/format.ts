// Small formatting helpers for the dates and numbers shown on the dashboards.

export function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(date)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-NG').format(value)
}
