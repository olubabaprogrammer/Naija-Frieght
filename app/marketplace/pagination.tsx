// Previous and next links for a marketplace board, 12 cards a page.

import Link from 'next/link'
import {
  marketplaceHref,
  totalPages,
  type MarketplaceParams,
  type MarketplaceTab,
} from '@/lib/marketplace/filters'

export function MarketplacePagination({
  tab,
  params,
  total,
}: {
  tab: MarketplaceTab
  params: MarketplaceParams
  total: number
}) {
  const pages = totalPages(total)

  if (pages <= 1) return null

  const page = Math.min(params.page, pages)
  const previous = page > 1 ? page - 1 : null
  const next = page < pages ? page + 1 : null

  return (
    <nav className="pagination" aria-label="Marketplace pages">
      {previous ? (
        <Link
          className="button button--secondary button--small"
          href={marketplaceHref(tab, params, { page: previous })}
        >
          Previous
        </Link>
      ) : (
        <span className="button button--secondary button--small" aria-disabled="true">
          Previous
        </span>
      )}

      <span className="meta">
        Page {page} of {pages} · {total} {total === 1 ? 'result' : 'results'}
      </span>

      {next ? (
        <Link
          className="button button--secondary button--small"
          href={marketplaceHref(tab, params, { page: next })}
        >
          Next
        </Link>
      ) : (
        <span className="button button--secondary button--small" aria-disabled="true">
          Next
        </span>
      )}
    </nav>
  )
}
