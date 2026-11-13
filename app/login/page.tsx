// Login page: email + password form backed by the login server action.

import Link from 'next/link'
import { LoginForm } from './login-form'

export default function LoginPage() {
  return (
    <main className="container">
      <div className="card">
        <h1>Sign in</h1>
        <p className="subtitle">Welcome back to Naija Freight.</p>
        <LoginForm />
        <p className="auth-footer">
          No account yet? <Link href="/signup">Create one</Link>
        </p>
      </div>
    </main>
  )
}
