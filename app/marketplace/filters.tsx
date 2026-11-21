// The filters of the marketplace boards: the from and to states, the load
// type, a date range, the sort and the "only mine" switch.

import Link from 'next/link'
import { NIGERIAN_STATES } from '@/lib/constants'
import {
  LOAD_SORTS,
  TRUCK_SORTS,
  type MarketplaceParams,
  type MarketplaceTab,
} from '@/lib/marketplace/filters'
import type { LoadType } from '@/lib/queries/load-types'

export function MarketplaceFilters({
  tab,
  params,
  loadTypes,
}: {
  tab: MarketplaceTab
  params: MarketplaceParams
  loadTypes: LoadType[]
}) {
  const sorts = tab === 'trucks' ? TRUCK_SORTS : LOAD_SORTS
  const idPrefix = `marketplace-${tab}`

  return (
    <form
      className="marketplace-filters"
      method="get"
      action={`/marketplace/${tab}`}
    >
      {params.forLoad ? (
        <input type="hidden" name="for_load" value={params.forLoad} />
      ) : null}

      {params.forTrip ? (
        <input type="hidden" name="for_trip" value={params.forTrip} />
      ) : null}

      <div className="field">
        <label htmlFor={`${idPrefix}-origin`}>From state</label>
        <select
          id={`${idPrefix}-origin`}
          name="origin"
          defaultValue={params.origin ?? ''}
        >
          <option value="">Any state</option>
          {NIGERIAN_STATES.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-destination`}>To state</label>
        <select
          id={`${idPrefix}-destination`}
          name="destination"
          defaultValue={params.destination ?? ''}
        >
          <option value="">Any state</option>
          {NIGERIAN_STATES.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-type`}>Load type</label>
        <select
          id={`${idPrefix}-type`}
          name="type"
          defaultValue={params.type ?? ''}
        >
          <option value="">Any load type</option>
          {loadTypes.map((loadType) => (
            <option key={loadType.id} value={loadType.id}>
              {loadType.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-from`}>
          {tab === 'trucks' ? 'Departing from' : 'Deadline from'}
        </label>
        <input
          id={`${idPrefix}-from`}
          name="from"
          type="date"
          defaultValue={params.from ?? ''}
        />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-to`}>
          {tab === 'trucks' ? 'Departing before' : 'Deadline before'}
        </label>
        <input
          id={`${idPrefix}-to`}
          name="to"
          type="date"
          defaultValue={params.to ?? ''}
        />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-sort`}>Sort by</label>
        <select
          id={`${idPrefix}-sort`}
          name="sort"
          defaultValue={params.sort}
        >
          {sorts.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field marketplace-filters__check">
        <label>
          <input
            type="checkbox"
            name="mine"
            value="1"
            defaultChecked={params.mine}
          />{' '}
          Only mine
        </label>
      </div>

      <div className="marketplace-filters__actions">
        <button className="button button--small" type="submit">
          Apply filters
        </button>
        <Link className="button button--secondary button--small" href={`/marketplace/${tab}`}>
          Clear
        </Link>
      </div>
    </form>
  )
}
