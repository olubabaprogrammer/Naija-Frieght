// Login page: email + password form backed by the login server action.

import Link from 'next/link'
import { AuthNav } from '@/app/components/auth-nav'
import { LoginForm } from './login-form'

export default function LoginPage() {
  return (
    <>
      <AuthNav />
      <main className="container" id="auth-content" tabIndex={-1}>
      <div className="card">
        <h1>
          Sign <span className="signup-title-accent">in</span>
        </h1>
        <p className="subtitle">Welcome back to Naija Freight.</p>
        <LoginForm />
        <p className="auth-footer">
          No account yet? <Link href="/signup">Create one</Link>
        </p>
      </div>
      </main>
    </>
  )
}
