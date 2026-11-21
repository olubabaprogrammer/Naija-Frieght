// The fit of a load on a truck: the five badges, the overall verdict, the
// plain-English reasons and, when there is one, the estimated share.

import { formatNaira } from '@/lib/format'
import type { FitResult, FitVerdict } from '@/lib/marketplace/fit'

const VERDICT_CLASS: Record<FitVerdict, string> = {
  'Good fit': 'fit__verdict--good',
  'Partial fit': 'fit__verdict--partial',
  Mismatch: 'fit__verdict--mismatch',
}

export function FitBadges({
  fit,
  showReasons = true,
}: {
  fit: FitResult
  showReasons?: boolean
}) {
  return (
    <div className="fit">
      <p className={`fit__verdict ${VERDICT_CLASS[fit.verdict]}`}>
        {fit.verdict}
      </p>

      <ul className="fit__badges" aria-label="Fit checks">
        {fit.badges.map((badge) => (
          <li
            className={`fit__badge ${badge.passed ? 'fit__badge--pass' : 'fit__badge--fail'}`}
            key={badge.key}
            title={badge.detail}
          >
            <span aria-hidden="true">{badge.passed ? '✓' : '✕'}</span>{' '}
            {badge.label}
          </li>
        ))}
      </ul>

      {showReasons ? (
        <ul className="fit__reasons">
          {fit.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}

      {fit.hasSystemQuote && fit.quote ? (
        <p className="fit__price">
          Your share is about{' '}
          <strong>{formatNaira(fit.quote.quote.quote)}</strong>
        </p>
      ) : null}
    </div>
  )
}
