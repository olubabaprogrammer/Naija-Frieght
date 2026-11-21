// The "For which of my loads / trips?" selector. The choice lives in the
// query string so the fit view can be shared with a link.

import {
  type MarketplaceParams,
  type MarketplaceTab,
} from '@/lib/marketplace/filters'

export type SelectionOption = {
  id: string
  label: string
}

export function MarketplaceSelection({
  tab,
  params,
  options,
  param,
  label,
  emptyHint,
}: {
  tab: MarketplaceTab
  params: MarketplaceParams
  options: SelectionOption[]
  param: 'for_load' | 'for_trip'
  label: string
  emptyHint: string
}) {
  if (options.length === 0) {
    return (
      <div className="marketplace-selection">
        <p className="meta">{emptyHint}</p>
      </div>
    )
  }

  const selected =
    param === 'for_load' ? params.forLoad : params.forTrip

  return (
    <form
      className="marketplace-selection"
      method="get"
      action={`/marketplace/${tab}`}
    >
      {params.origin ? (
        <input type="hidden" name="origin" value={params.origin} />
      ) : null}
      {params.destination ? (
        <input type="hidden" name="destination" value={params.destination} />
      ) : null}
      {params.type ? (
        <input type="hidden" name="type" value={params.type} />
      ) : null}
      {params.from ? (
        <input type="hidden" name="from" value={params.from} />
      ) : null}
      {params.to ? <input type="hidden" name="to" value={params.to} /> : null}
      {params.sort !== 'soonest' ? (
        <input type="hidden" name="sort" value={params.sort} />
      ) : null}
      {params.mine ? <input type="hidden" name="mine" value="1" /> : null}

      {param === 'for_load' && params.forTrip ? (
        <input type="hidden" name="for_trip" value={params.forTrip} />
      ) : null}

      {param === 'for_trip' && params.forLoad ? (
        <input type="hidden" name="for_load" value={params.forLoad} />
      ) : null}

      <label className="price-label" htmlFor={`marketplace-${param}`}>
        {label}
      </label>

      <select
        id={`marketplace-${param}`}
        name={param}
        defaultValue={selected ?? options[0].id}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>

      <button className="button button--small" type="submit">
        Show fit
      </button>
    </form>
  )
}
