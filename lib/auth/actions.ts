// Server actions for authentication: signup, login and logout.
// This module is marked 'use server' so client forms can call it directly.

'use server'

import { redirect } from 'next/navigation'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { ActionState } from '@/lib/auth/types'

const NOT_CONFIGURED =
  'Supabase is not configured yet. Add your project URL and anon key to .env.local.'

export async function signup(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const fullName = String(formData.get('full_name') ?? '').trim()
  const phone = String(formData.get('phone') ?? '').trim()
  const role = String(formData.get('role') ?? 'farmer')

  if (!email || !password || !fullName || !phone) {
    return { error: 'All fields are required.' }
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' }
  }
  if (role !== 'farmer' && role !== 'truck_owner') {
    return { error: 'Choose a valid role.' }
  }

  if (!isSupabaseConfigured()) {
    return { error: NOT_CONFIGURED }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone,
        role,
      },
    },
  })

  if (error) {
    return { error: error.message }
  }

  // With email confirmation enabled there is no session yet.
  if (!data.session) {
    return {
      error: null,
      message: 'Account created. Check your email to confirm it, then sign in.',
    }
  }

  redirect('/dashboard')
}

export async function login(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    return { error: 'Email and password are required.' }
  }

  if (!isSupabaseConfigured()) {
    return { error: NOT_CONFIGURED }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { error: error.message }
  }

  redirect('/dashboard')
}

export async function logout() {
  if (!isSupabaseConfigured()) {
    redirect('/login')
  }

  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
