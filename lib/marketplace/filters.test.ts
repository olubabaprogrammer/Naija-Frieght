// Unit tests for the marketplace query-string parser and link builder.

import { describe, expect, it } from 'vitest'
import {
  MARKETPLACE_PAGE_SIZE,
  marketplaceHref,
  parseMarketplaceParams,
  rangeEnd,
  rangeStart,
  totalPages,
  type MarketplaceParams,
} from './filters'

const defaults: MarketplaceParams = {
  tab: 'trucks',
  origin: null,
  destination: null,
  type: null,
  from: null,
  to: null,
  sort: 'soonest',
  page: 1,
  forLoad: null,
  forTrip: null,
  mine: false,
}

describe('parseMarketplaceParams', () => {
  it('returns the defaults for an empty query string', () => {
    expect(parseMarketplaceParams({})).toEqual(defaults)
  })

  it('reads the filters, the sort, the page, the selection and mine', () => {
    const result = parseMarketplaceParams({
      tab: 'loads',
      origin: 'Lagos',
      destination: 'Kaduna',
      type: 'fresh_produce',
      from: '2027-01-01',
      to: '2027-01-31',
      sort: 'heaviest',
      page: '3',
      for_trip: '123e4567-e89b-12d3-a456-426614174000',
      mine: '1',
    })

    expect(result).toEqual({
      tab: 'loads',
      origin: 'Lagos',
      destination: 'Kaduna',
      type: 'fresh_produce',
      from: '2027-01-01',
      to: '2027-01-31',
      sort: 'heaviest',
      page: 3,
      forLoad: null,
      forTrip: '123e4567-e89b-12d3-a456-426614174000',
      mine: true,
    })
  })

  it('reads the camelCase selection names too', () => {
    const result = parseMarketplaceParams({
      forLoad: '123e4567-e89b-12d3-a456-426614174000',
    })

    expect(result.forLoad).toBe('123e4567-e89b-12d3-a456-426614174000')
  })

  it('falls back to the default tab and sort for unknown values', () => {
    const result = parseMarketplaceParams({ tab: 'nope', sort: 'cheapest' })

    expect(result.tab).toBe('trucks')
    expect(result.sort).toBe('soonest')
  })

  it('does not accept the heaviest sort on the trucks tab', () => {
    expect(parseMarketplaceParams({ sort: 'heaviest' }).sort).toBe('soonest')
  })

  it('takes the tab argument as the fallback', () => {
    expect(parseMarketplaceParams({}, 'loads').tab).toBe('loads')
  })

  it('ignores a state that is not in the list', () => {
    expect(parseMarketplaceParams({ origin: 'Atlantis' }).origin).toBeNull()
    expect(parseMarketplaceParams({ destination: 'Lagos' }).destination).toBe(
      'Lagos',
    )
  })

  it('ignores a date that is not a real day', () => {
    expect(parseMarketplaceParams({ from: '2027-02-31' }).from).toBeNull()
    expect(parseMarketplaceParams({ to: 'not-a-date' }).to).toBeNull()
  })

  it('ignores a load type that is not a simple id', () => {
    expect(parseMarketplaceParams({ type: 'Fresh Produce!' }).type).toBeNull()
    expect(parseMarketplaceParams({ type: 'dry_grains' }).type).toBe('dry_grains')
  })

  it('ignores an id that is not a uuid', () => {
    expect(parseMarketplaceParams({ for_load: 'x' }).forLoad).toBeNull()
  })

  it('keeps the page a positive whole number', () => {
    expect(parseMarketplaceParams({ page: '0' }).page).toBe(1)
    expect(parseMarketplaceParams({ page: '2.5' }).page).toBe(1)
    expect(parseMarketplaceParams({ page: '-4' }).page).toBe(1)
    expect(parseMarketplaceParams({ page: '4' }).page).toBe(4)
  })
})

describe('rangeStart and rangeEnd', () => {
  it('turns a date into the start and the end of that day', () => {
    expect(rangeStart('2027-01-05')).toBe('2027-01-05T00:00:00.000Z')
    expect(rangeEnd('2027-01-05')).toBe('2027-01-05T23:59:59.999Z')
  })

  it('keeps a missing date as no bound', () => {
    expect(rangeStart(null)).toBeNull()
    expect(rangeEnd(null)).toBeNull()
  })
})

describe('marketplaceHref', () => {
  it('returns the bare page when everything is at its default', () => {
    expect(marketplaceHref('trucks', defaults)).toBe('/marketplace/trucks')
  })

  it('keeps only the values that are not the defaults', () => {
    const params: MarketplaceParams = {
      ...defaults,
      origin: 'Lagos',
      sort: 'newest',
      page: 2,
      mine: true,
    }

    expect(marketplaceHref('trucks', params)).toBe(
      '/marketplace/trucks?origin=Lagos&sort=newest&page=2&mine=1',
    )
  })

  it('applies the overrides and drops a value set to null', () => {
    const params: MarketplaceParams = {
      ...defaults,
      origin: 'Lagos',
      type: 'dry_grains',
    }

    expect(
      marketplaceHref('loads', params, { type: null, sort: 'heaviest' }),
    ).toBe('/marketplace/loads?origin=Lagos&sort=heaviest')
  })

  it('writes the selection under the snake_case names', () => {
    const params: MarketplaceParams = {
      ...defaults,
      forLoad: '123e4567-e89b-12d3-a456-426614174000',
    }

    expect(marketplaceHref('trucks', params)).toContain(
      'for_load=123e4567-e89b-12d3-a456-426614174000',
    )
  })
})

describe('totalPages', () => {
  it('counts the pages of a result set', () => {
    expect(totalPages(0)).toBe(1)
    expect(totalPages(1)).toBe(1)
    expect(totalPages(MARKETPLACE_PAGE_SIZE)).toBe(1)
    expect(totalPages(MARKETPLACE_PAGE_SIZE + 1)).toBe(2)
  })
})
