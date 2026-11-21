// Pure parsing and link building for the marketplace query string: the tab,
// the filters, the sort, the page and the "forLoad" / "forTrip" selection.

import { NIGERIAN_STATES } from '@/lib/constants'

export const MARKETPLACE_PAGE_SIZE = 12

export type MarketplaceTab = 'trucks' | 'loads'
export type TruckSort = 'soonest' | 'newest'
export type LoadSort = 'soonest' | 'newest' | 'heaviest'
export type MarketplaceSort = TruckSort | LoadSort

export type MarketplaceParams = {
  tab: MarketplaceTab
  origin: string | null
  destination: string | null
  type: string | null
  // A date without a time, in the value a date input uses: YYYY-MM-DD.
  from: string | null
  to: string | null
  sort: MarketplaceSort
  page: number
  forLoad: string | null
  forTrip: string | null
  mine: boolean
}

export type RawSearchParams = Record<string, string | string[] | undefined>

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LOAD_TYPE_PATTERN = /^[a-z0-9_]{1,40}$/
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export const TRUCK_SORTS: { value: TruckSort; label: string }[] = [
  { value: 'soonest', label: 'Leaving soonest' },
  { value: 'newest', label: 'Newest posts' },
]

export const LOAD_SORTS: { value: LoadSort; label: string }[] = [
  { value: 'soonest', label: 'Deadline soonest' },
  { value: 'newest', label: 'Newest posts' },
  { value: 'heaviest', label: 'Heaviest first' },
]

function single(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw

  return (value ?? '').trim()
}

function isNigerianState(value: string): boolean {
  return (NIGERIAN_STATES as readonly string[]).includes(value)
}

function readState(raw: string | string[] | undefined): string | null {
  const value = single(raw)

  return value && isNigerianState(value) ? value : null
}

function readType(raw: string | string[] | undefined): string | null {
  const value = single(raw).toLowerCase()

  return LOAD_TYPE_PATTERN.test(value) ? value : null
}

// A date input value that really is a day of the calendar.
function readDate(raw: string | string[] | undefined): string | null {
  const value = single(raw)
  const match = DATE_PATTERN.exec(value)

  if (!match) return null

  const [, year, month, day] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))

  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null
  }

  return value
}

function readUuid(raw: string | string[] | undefined): string | null {
  const value = single(raw)

  return UUID_PATTERN.test(value) ? value : null
}

function readPage(raw: string | string[] | undefined): number {
  const value = Number(single(raw))

  if (!Number.isInteger(value) || value < 1) return 1

  return Math.min(value, 10000)
}

function readMine(raw: string | string[] | undefined): boolean {
  const value = single(raw).toLowerCase()

  return value === '1' || value === 'true' || value === 'on' || value === 'yes'
}

function readTab(
  raw: string | string[] | undefined,
  fallback: MarketplaceTab,
): MarketplaceTab {
  const value = single(raw).toLowerCase()

  if (value === 'trucks' || value === 'loads') return value

  return fallback
}

function readSort(
  raw: string | string[] | undefined,
  tab: MarketplaceTab,
): MarketplaceSort {
  const value = single(raw).toLowerCase()

  if (tab === 'trucks') {
    return value === 'newest' ? 'newest' : 'soonest'
  }

  if (value === 'newest' || value === 'heaviest') return value

  return 'soonest'
}

// Reads the query string of a marketplace page. A value that is not known
// falls back to its default, so a hand-edited URL can never break a page.
export function parseMarketplaceParams(
  raw: RawSearchParams,
  fallbackTab: MarketplaceTab = 'trucks',
): MarketplaceParams {
  const tab = readTab(raw.tab, fallbackTab)

  return {
    tab,
    origin: readState(raw.origin),
    destination: readState(raw.destination),
    type: readType(raw.type),
    from: readDate(raw.from),
    to: readDate(raw.to),
    sort: readSort(raw.sort, tab),
    page: readPage(raw.page),
    forLoad: readUuid(raw.for_load ?? raw.forLoad),
    forTrip: readUuid(raw.for_trip ?? raw.forTrip),
    mine: readMine(raw.mine),
  }
}

// The start and the end of the chosen day, in the ISO form the database
// functions compare against. A missing date is null, which means "no bound".
export function rangeStart(date: string | null): string | null {
  return date ? `${date}T00:00:00.000Z` : null
}

export function rangeEnd(date: string | null): string | null {
  return date ? `${date}T23:59:59.999Z` : null
}

// The link to a marketplace page, with only the values that differ from the
// defaults, so a shared link stays short and readable.
export function marketplaceHref(
  tab: MarketplaceTab,
  params: MarketplaceParams,
  overrides: Partial<MarketplaceParams> = {},
): string {
  const merged: MarketplaceParams = { ...params, ...overrides, tab }
  const search = new URLSearchParams()

  if (merged.origin) search.set('origin', merged.origin)
  if (merged.destination) search.set('destination', merged.destination)
  if (merged.type) search.set('type', merged.type)
  if (merged.from) search.set('from', merged.from)
  if (merged.to) search.set('to', merged.to)
  if (merged.sort && merged.sort !== 'soonest') search.set('sort', merged.sort)
  if (merged.page > 1) search.set('page', String(merged.page))
  if (merged.forLoad) search.set('for_load', merged.forLoad)
  if (merged.forTrip) search.set('for_trip', merged.forTrip)
  if (merged.mine) search.set('mine', '1')

  const query = search.toString()

  return `/marketplace/${tab}${query ? `?${query}` : ''}`
}

// The last page of a result set, never below 1.
export function totalPages(total: number): number {
  return Math.max(1, Math.ceil(total / MARKETPLACE_PAGE_SIZE))
}
