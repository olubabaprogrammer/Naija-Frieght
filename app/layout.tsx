// Root layout: shared HTML shell, site navigation and global stylesheet for all routes.

import type { Metadata } from 'next'
import { SiteNav } from './components/site-nav'
import './globals.css'

export const metadata: Metadata = {
  title: 'Naija Freight',
  description: 'Freight matching for Nigerian farmers and truck owners.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteNav />
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
      </body>
    </html>
  )
}
