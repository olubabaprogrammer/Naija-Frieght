// Pure helpers that turn the json of admin_overview() into the numbers the admin pages show.

import { formatKobo, formatNumber } from '@/lib/format'
import { STAGE_LABELS, type ShipmentStage } from '@/lib/shipments/stages'

// The stages a shipment is still moving through. A shipment that is at one of
// these stages is an active shipment.
const ACTIVE_STAGES: ShipmentStage[] = ['picked_up', 'in_transit', 'arrived']

const ROLE_LABELS: Record<string, string> = {
  farmer: 'Farmer',
  truck_owner: 'Truck owner',
}

export type CountLine = {
  key: string
  label: string
  count: number
  countLabel: string
  percentage: number
  percentageLabel: string
}

export type MoneyLine = {
  kobo: number
  amount: string
  percentage: number
  percentageLabel: string
}

export type Breakdown = {
  total: number
  totalLabel: string
  lines: CountLine[]
}

export type AdminSummary = {
  users: Breakdown
  loads: Breakdown
  trips: Breakdown
  matches: Breakdown
  shipments: Breakdown & {
    active: number
    activeLabel: string
    activePercentage: number
    activePercentageLabel: string
  }
  money: {
    paid: MoneyLine
    held: MoneyLine
    released: MoneyLine
    refunded: MoneyLine
    disputed: MoneyLine
    total: MoneyLine
  }
  disputes: {
    count: number
    countLabel: string
    amount: MoneyLine
  }
}

// A percentage with one decimal, e.g. 12.5 becomes "12.5%".
export function formatPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0%'

  return `${Math.round(value * 10) / 10}%`
}

// The share of a part of a whole, in percent. A whole of zero gives zero.
export function percentageOf(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0

  return Math.round((part / whole) * 1000) / 10
}

// Turns the json of admin_overview() into the numbers the pages show. Every
// key is optional: a missing key, a null or a value that is not a number
// simply means zero, so the overview never breaks.
export function summarizeOverview(raw: unknown): AdminSummary {
  const overview = toRecord(raw)

  const users = toBreakdown(overview.users_by_role, 'role')
  const loads = toBreakdown(overview.loads_by_status, 'status')
  const trips = toBreakdown(overview.trips_by_status, 'status')
  const matches = toBreakdown(overview.matches_by_status, 'status')
  const shipments = toBreakdown(overview.shipments_by_stage, 'stage')

  const payments = toRecord(overview.payments_kobo)

  const paidKobo = toNumber(payments.paid)
  const heldKobo = toNumber(payments.held)
  const releasedKobo = toNumber(payments.released)
  const refundedKobo = toNumber(payments.refunded)
  const disputedKobo = toNumber(payments.disputed)

  const activeCount = ACTIVE_STAGES.reduce((total, stage) => {
    const line = shipments.lines.find((entry) => entry.key === stage)

    return total + (line?.count ?? 0)
  }, 0)

  const activePercentage = percentageOf(activeCount, shipments.total)

  const disputesCount = toNumber(overview.open_disputes)

  return {
    users,
    loads,
    trips,
    matches,
    shipments: {
      ...shipments,
      active: activeCount,
      activeLabel: formatNumber(activeCount),
      activePercentage,
      activePercentageLabel: formatPercent(activePercentage),
    },
    money: {
      paid: toMoneyLine(paidKobo, paidKobo),
      held: toMoneyLine(heldKobo, paidKobo),
      released: toMoneyLine(releasedKobo, paidKobo),
      refunded: toMoneyLine(refundedKobo, paidKobo),
      disputed: toMoneyLine(disputedKobo, paidKobo),
      total: toMoneyLine(paidKobo, paidKobo),
    },
    disputes: {
      count: disputesCount,
      countLabel: formatNumber(disputesCount),
      amount: toMoneyLine(disputedKobo, paidKobo),
    },
  }
}

// A group of counts, like the users by role or the shipments by stage.
function toBreakdown(raw: unknown, kind: 'role' | 'status' | 'stage'): Breakdown {
  const counts = toCountMap(raw)
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)

  const lines = Object.entries(counts)
    .map(([key, count]) => {
      const percentage = percentageOf(count, total)

      return {
        key,
        label: labelFor(key, kind),
        count,
        countLabel: formatNumber(count),
        percentage,
        percentageLabel: formatPercent(percentage),
      }
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))

  return { total, totalLabel: formatNumber(total), lines }
}

// A label for a key of the json: the roles and the stages have their own
// labels, the statuses are turned into plain words.
function labelFor(key: string, kind: 'role' | 'status' | 'stage'): string {
  if (kind === 'role') {
    return ROLE_LABELS[key] ?? humanize(key)
  }

  if (kind === 'stage') {
    const stage = STAGE_LABELS[key as ShipmentStage]
    return stage ?? humanize(key)
  }

  return humanize(key)
}

function humanize(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').trim()

  if (!words) return key

  return words.charAt(0).toUpperCase() + words.slice(1)
}

// An amount in kobo, shown in naira and as a share of the money that was paid.
function toMoneyLine(kobo: number, wholeKobo: number): MoneyLine {
  const percentage = percentageOf(kobo, wholeKobo)

  return {
    kobo,
    amount: formatKobo(kobo),
    percentage,
    percentageLabel: formatPercent(percentage),
  }
}

// The counts of a json object. A value that is not a number is skipped.
function toCountMap(raw: unknown): Record<string, number> {
  const record = toRecord(raw)
  const counts: Record<string, number> = {}

  for (const [key, value] of Object.entries(record)) {
    const count = toNumber(value)

    if (count > 0) {
      counts[key] = count
    }
  }

  return counts
}

function toRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}

  return raw as Record<string, unknown>
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0

  const number = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(number)) return 0

  return number
}
