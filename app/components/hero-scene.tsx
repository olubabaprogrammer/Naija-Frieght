// The little animated scene of the landing page: a load appears, a truck
// arrives, a line connects them and the load is matched. The animation is
// plain CSS, it can be paused, skipped and it is switched off for visitors
// who ask for reduced motion.

'use client'

import { useEffect, useState } from 'react'

export function HeroScene() {
  const [paused, setPaused] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')

    const update = () => setReducedMotion(query.matches)

    update()
    query.addEventListener('change', update)

    return () => query.removeEventListener('change', update)
  }, [])

  const className = [
    'hero-scene',
    paused ? 'hero-scene--paused' : '',
    skipped || reducedMotion ? 'hero-scene--ended' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={className}>
      <div className="scene-loads">
        <p className="scene-chip scene-chip--one">1,200 kg of fresh produce</p>
        <p className="scene-chip scene-chip--two">Lagos to Kano</p>
        <p className="scene-chip scene-chip--three">Deadline: in six days</p>
      </div>

      <span className="scene-route" aria-hidden="true" />

      <div className="scene-truck" aria-hidden="true">
        <span className="scene-truck__cargo" />
        <span className="scene-truck__cab" />
        <span className="scene-truck__wheel scene-truck__wheel--back" />
        <span className="scene-truck__wheel scene-truck__wheel--front" />
      </div>

      <p className="scene-badge">Matched</p>

      {reducedMotion ? null : (
        <div className="scene-controls">
          <button
            className="button button--secondary button--small"
            type="button"
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? 'Play the animation' : 'Pause the animation'}
          </button>

          <button
            className="button button--secondary button--small"
            type="button"
            onClick={() => setSkipped(true)}
          >
            Skip the animation
          </button>
        </div>
      )}
    </div>
  )
}
