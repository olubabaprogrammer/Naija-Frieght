// Next.js configuration for the Naija Freight app.

import type { NextConfig } from 'next'

// Basic security headers for every response.
//
// These three headers do not touch the Paystack checkout (the farmer is sent
// to Paystack in a redirect and comes back to /payments/callback) and they do
// not touch Supabase Realtime (the shipment timeline uses a websocket, which
// is not a framed document and does not go through the document policy).
const securityHeaders = [
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
]

const nextConfig: NextConfig = {
  // The avatar form sends a photo up to 2 MB through a server action. The
  // default limit is 1 MB, so it is raised a little above the photo limit.
  experimental: {
    serverActions: {
      bodySizeLimit: '3mb',
    },
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/',
          destination: '/landing/index.html',
        },
      ],
    }
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ]
  },
}

export default nextConfig
