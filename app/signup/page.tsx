// Signup page: collects email, password, full name, phone and role.

import Link from 'next/link'
import { SignupForm } from './signup-form'

export default function SignupPage() {
  return (
    <main className="container">
      <div className="card">
        <h1>Create your account</h1>
        <p className="subtitle">Join Naija Freight as a farmer or a truck owner.</p>
        <SignupForm />
        <p className="auth-footer">
          Already registered? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </main>
  )
}
