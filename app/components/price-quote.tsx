// The price of a load on a truck: the amount and the lines that explain how
// it was worked out.

import { formatNaira } from '@/lib/format'
import { describeBreakdown, type PriceBreakdown } from '@/lib/pricing/breakdown'
import { describeQuote, type Quote } from '@/lib/pricing/share'

export function PriceQuote({
  quote,
  title,
}: {
  quote: Quote
  title?: string
}) {
  return (
    <div className="price-quote">
      {title ? <p className="price-quote__title label-caps">{title}</p> : null}
      <p className="price-quote__amount">{formatNaira(quote.quote)}</p>
      <PriceLines lines={describeQuote(quote)} />
    </div>
  )
}

// The breakdown that was stored with the match: the price as it was worked
// out when the request was accepted.
export function StoredPriceBreakdown({
  breakdown,
}: {
  breakdown: PriceBreakdown
}) {
  return (
    <div className="price-quote">
      <p className="price-quote__amount">{formatNaira(breakdown.quote)}</p>
      <PriceLines lines={describeBreakdown(breakdown)} />
    </div>
  )
}

function PriceLines({ lines }: { lines: string[] }) {
  return (
    <ul className="price-quote__lines">
      {lines.map((line) => (
        <li className="price-quote__line" key={line}>
          {line}
        </li>
      ))}
    </ul>
  )
}
