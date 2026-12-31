// Signup page: collects email, password, full name, phone and role.

import Link from 'next/link'
import { AuthNav } from '@/app/components/auth-nav'
import { SignupForm } from './signup-form'

export default function SignupPage() {
  return (
    <>
      <AuthNav />
      <main className="container" id="auth-content" tabIndex={-1}>
      <div className="card">
        <h1>
          Create your <span className="signup-title-accent">account</span>
        </h1>
        <SignupForm />
        <p className="auth-footer">
          Already registered? <Link href="/login">Sign in</Link>
        </p>
      </div>
      </main>
    </>
  )
}
