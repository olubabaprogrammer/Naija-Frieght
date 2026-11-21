// Unit tests for the admin summary: the json of admin_overview() turned into the numbers the admin pages show.

import { describe, expect, it } from 'vitest'
import { formatPercent, percentageOf, summarizeOverview } from './summary'

describe('summarizeOverview with empty data', () => {
  it('returns zeroes for an empty object', () => {
    const summary = summarizeOverview({})

    expect(summary.users.total).toBe(0)
    expect(summary.users.lines).toEqual([])
    expect(summary.loads.total).toBe(0)
    expect(summary.trips.total).toBe(0)
    expect(summary.matches.total).toBe(0)
    expect(summary.shipments.total).toBe(0)
    expect(summary.shipments.active).toBe(0)
    expect(summary.money.paid.kobo).toBe(0)
    expect(summary.money.paid.amount).toBe('₦0.00')
    expect(summary.disputes.count).toBe(0)
  })

  it('returns zeroes for nothing at all', () => {
    const summary = summarizeOverview(null)

    expect(summary.users.total).toBe(0)
    expect(summary.money.held.amount).toBe('₦0.00')
    expect(summary.disputes.countLabel).toBe('0')
  })

  it('returns zeroes for a json that is not an object', () => {
    const summary = summarizeOverview('not json')

    expect(summary.matches.total).toBe(0)
    expect(summary.money.disputed.kobo).toBe(0)
  })

  it('gives every amount a zero percentage', () => {
    const summary = summarizeOverview({ payments_kobo: { paid: 0, held: 0 } })

    expect(summary.money.held.percentage).toBe(0)
    expect(summary.money.held.percentageLabel).toBe('0%')
  })
})

describe('summarizeOverview with missing keys', () => {
  it('treats a missing group as empty', () => {
    const summary = summarizeOverview({
      users_by_role: { farmer: 3, truck_owner: 2 },
    })

    expect(summary.users.total).toBe(5)
    expect(summary.loads.total).toBe(0)
    expect(summary.trips.lines).toEqual([])
  })

  it('treats a missing amount as zero', () => {
    const summary = summarizeOverview({
      payments_kobo: { paid: 100000 },
    })

    expect(summary.money.paid.kobo).toBe(100000)
    expect(summary.money.paid.amount).toBe('₦1,000.00')
    expect(summary.money.held.kobo).toBe(0)
    expect(summary.money.refunded.amount).toBe('₦0.00')
  })

  it('skips a value that is not a number', () => {
    const summary = summarizeOverview({
      users_by_role: { farmer: 3, truck_owner: 'many' },
      payments_kobo: { paid: 'lots', held: 5000 },
    })

    expect(summary.users.total).toBe(3)
    expect(summary.money.paid.kobo).toBe(0)
    expect(summary.money.held.kobo).toBe(5000)
  })
})

describe('summarizeOverview with the full overview', () => {
  const overview = {
    users_by_role: { farmer: 8, truck_owner: 2 },
    loads_by_status: { open: 4, matched: 3, delivered: 1 },
    trips_by_status: { open: 2, full: 1 },
    matches_by_status: { accepted: 3, pending: 1 },
    shipments_by_stage: { picked_up: 1, in_transit: 1, arrived: 1, delivered: 2 },
    payments_kobo: {
      paid: 500000,
      held: 200000,
      released: 250000,
      refunded: 25000,
      disputed: 25000,
    },
    open_disputes: 2,
  }

  it('adds up the users by role', () => {
    const summary = summarizeOverview(overview)

    expect(summary.users.total).toBe(10)
    expect(summary.users.totalLabel).toBe('10')
    expect(summary.users.lines.map((line) => line.key)).toEqual([
      'farmer',
      'truck_owner',
    ])
    expect(summary.users.lines[0].label).toBe('Farmer')
    expect(summary.users.lines[0].percentage).toBe(80)
    expect(summary.users.lines[0].percentageLabel).toBe('80%')
  })

  it('counts the shipments that are still moving', () => {
    const summary = summarizeOverview(overview)

    expect(summary.shipments.total).toBe(5)
    expect(summary.shipments.active).toBe(3)
    expect(summary.shipments.activeLabel).toBe('3')
    expect(summary.shipments.activePercentage).toBe(60)
  })

  it('labels the stages the way the shipment page does', () => {
    const summary = summarizeOverview(overview)

    const labels = summary.shipments.lines.map((line) => line.label)

    expect(labels).toContain('In transit')
    expect(labels).toContain('Delivered')
  })

  it('shows the money in naira', () => {
    const summary = summarizeOverview(overview)

    expect(summary.money.paid.amount).toBe('₦5,000.00')
    expect(summary.money.held.amount).toBe('₦2,000.00')
    expect(summary.money.released.amount).toBe('₦2,500.00')
    expect(summary.money.refunded.amount).toBe('₦250.00')
    expect(summary.money.disputed.amount).toBe('₦250.00')
    expect(summary.money.total.amount).toBe('₦5,000.00')
  })

  it('shows every amount as a share of the money that was paid', () => {
    const summary = summarizeOverview(overview)

    expect(summary.money.held.percentage).toBe(40)
    expect(summary.money.held.percentageLabel).toBe('40%')
    expect(summary.money.released.percentage).toBe(50)
    expect(summary.money.disputed.percentage).toBe(5)
    expect(summary.money.paid.percentage).toBe(100)
  })

  it('counts the open disputes', () => {
    const summary = summarizeOverview(overview)

    expect(summary.disputes.count).toBe(2)
    expect(summary.disputes.countLabel).toBe('2')
    expect(summary.disputes.amount.amount).toBe('₦250.00')
  })
})

describe('the percentage helpers', () => {
  it('rounds to one decimal', () => {
    expect(percentageOf(1, 3)).toBe(33.3)
    expect(formatPercent(percentageOf(1, 3))).toBe('33.3%')
  })

  it('gives zero when the whole is zero', () => {
    expect(percentageOf(5, 0)).toBe(0)
    expect(percentageOf(5, -1)).toBe(0)
  })

  it('gives zero for a negative part', () => {
    expect(formatPercent(-10)).toBe('0%')
  })
})
