// Client component for picking the states a trip passes through, in travel order.

'use client'

import { useState } from 'react'
import { NIGERIAN_STATES } from '@/lib/constants'

export function StateMultiSelect({
  id,
  name,
  label,
}: {
  id: string
  name: string
  label: string
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [choice, setChoice] = useState('')

  const available = NIGERIAN_STATES.filter((state) => !selected.includes(state))

  function add() {
    if (!choice || selected.includes(choice)) return
    setSelected([...selected, choice])
    setChoice('')
  }

  function remove(state: string) {
    setSelected(selected.filter((item) => item !== state))
  }

  function move(index: number, offset: number) {
    const target = index + offset
    if (target < 0 || target >= selected.length) return

    const next = [...selected]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setSelected(next)
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>

      <p className="meta">
        Optional. Pick the states the truck passes through, in the order it
        travels them.
      </p>

      <div className="via-row">
        <select
          id={id}
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
        >
          <option value="">Select a state</option>
          {available.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>

        <button
          className="button button--secondary button--small"
          type="button"
          onClick={add}
          disabled={!choice}
        >
          Add
        </button>
      </div>

      {selected.length > 0 ? (
        <ol className="via-list">
          {selected.map((state, index) => (
            <li className="via-item" key={state}>
              <span className="via-index">{index + 1}</span>
              <span className="via-name">{state}</span>
              <span className="via-controls">
                <button
                  className="button button--secondary button--small"
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${state} earlier`}
                >
                  Up
                </button>
                <button
                  className="button button--secondary button--small"
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === selected.length - 1}
                  aria-label={`Move ${state} later`}
                >
                  Down
                </button>
                <button
                  className="button button--secondary button--small"
                  type="button"
                  onClick={() => remove(state)}
                  aria-label={`Remove ${state}`}
                >
                  Remove
                </button>
              </span>
              <input type="hidden" name={name} value={state} />
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}
