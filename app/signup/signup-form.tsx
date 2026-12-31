// Client form component for the signup page, including the role choice.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import { signup } from '@/lib/auth/actions'
import type { ActionState } from '@/lib/auth/types'

const initialState: ActionState = { error: null }

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signup, initialState)

  return (
    <form action={formAction} className="form">
      {state.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}

      <div className="field">
        <label htmlFor="full_name">Full name</label>
        <input id="full_name" name="full_name" type="text" autoComplete="name" required />
      </div>

      <div className="field">
        <label htmlFor="phone">Phone number</label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          aria-describedby="phone_help"
          required
        />
        <p className="meta" id="phone_help">
          We text you here about your bookings and payments.
        </p>
      </div>

      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>

      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
        />
      </div>

      <fieldset className="field fieldset--plain">
        <legend className="fieldset__legend--plain">I am a</legend>
        <div className="role-options">
          <label className="role-option" htmlFor="role_farmer">
            <input
              id="role_farmer"
              type="radio"
              name="role"
              value="farmer"
              defaultChecked
            />
            Farmer
          </label>
          <label className="role-option" htmlFor="role_truck_owner">
            <input id="role_truck_owner" type="radio" name="role" value="truck_owner" />
            Truck owner
          </label>
        </div>
      </fieldset>

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Creating account...' : 'Create account'}
      </button>
    </form>
  )
}
