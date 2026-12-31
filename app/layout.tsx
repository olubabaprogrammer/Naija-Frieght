// Root layout: shared HTML shell, site navigation and global stylesheet for all routes.

import type { Metadata } from 'next'
import { Caveat, IBM_Plex_Mono, Outfit, Plus_Jakarta_Sans } from 'next/font/google'
import { SiteNav } from './components/site-nav'
import './globals.css'

const sansFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
})

const headingFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-heading',
  display: 'swap',
})

const monoFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
})

const cursiveFont = Caveat({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cursive',
  display: 'swap',
})

const authFont = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-auth',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Naija Freight',
  description: 'Freight matching for Nigerian farmers and truck owners.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${headingFont.variable} ${sansFont.variable} ${monoFont.variable} ${cursiveFont.variable} ${authFont.variable}`}
    >
      <body>
        <SiteNav />
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
      </body>
    </html>
  )
}
