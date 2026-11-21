// The marketplace entry point: farmers start on the trucks and truck owners
// start on the loads waiting.

import { redirect } from 'next/navigation'
import { requireProfile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export default async function MarketplacePage() {
  const { profile } = await requireProfile()

  redirect(
    profile.role === 'farmer'
      ? '/marketplace/trucks'
      : '/marketplace/loads',
  )
}
