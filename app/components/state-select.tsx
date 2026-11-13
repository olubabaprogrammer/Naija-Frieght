// Reusable dropdown for picking one of the Nigerian states.

import { NIGERIAN_STATES } from '@/lib/constants'

export function StateSelect({
  id,
  name,
  label,
}: {
  id: string
  name: string
  label: string
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} required defaultValue="">
        <option value="" disabled>
          Select a state
        </option>
        {NIGERIAN_STATES.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </select>
    </div>
  )
}
