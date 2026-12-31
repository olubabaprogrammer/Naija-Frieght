// The public demo page: it runs the real matching engine on sample data, in
// the browser. Nothing is read from or written to the database.

import type { Metadata } from 'next'
import { DemoNav } from '@/app/components/demo-nav'
import { DemoScreen } from './demo-screen'

export const metadata: Metadata = {
  title: 'Try the demo - Naija Freight',
  description:
    'See how Naija Freight matches a load to a truck: every check is explained, the rejections too, and the journey of the load is followed to the payment.',
}

export default function DemoPage() {
  return (
    <>
      <DemoNav />
      <DemoScreen />
    </>
  )
}
