// Client form component for the login page.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import { login } from '@/lib/auth/actions'
import type { ActionState } from '@/lib/auth/types'

const initialState: ActionState = { error: null }

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState)

  return (
    <form action={formAction} className="form">
      {state.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}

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
          autoComplete="current-password"
          required
        />
      </div>

      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  )
}
