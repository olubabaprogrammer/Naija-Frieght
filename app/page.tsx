// Home page: sends visitors to /dashboard, which routes them by role.

import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/dashboard')
}
