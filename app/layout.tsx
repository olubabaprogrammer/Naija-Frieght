// Root layout: shared HTML shell and global stylesheet for all routes.

import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Naija Freight',
  description: 'Freight matching for Nigerian farmers and truck owners.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
