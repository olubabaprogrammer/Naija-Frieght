// Sends a signed sample Paystack event to the local webhook so it can be tested without a public URL.

import { createHmac } from 'node:crypto'

async function main() {
  // The reference of the payment the event is about.
  const reference = process.argv[2]

  if (!reference) {
    console.error(
      'Usage: npm run test:webhook -- <reference> [amountKobo] [appUrl]',
    )
    console.error(
      'The reference is the one in the payments table for the match you paid for.',
    )
    process.exit(1)
  }

  const amountKobo = Number(process.argv[3] ?? 150000)
  const appUrl = (
    process.argv[4] ??
    process.env.NEXT_PUBLIC_APP_URL ??
    'http://localhost:3000'
  ).replace(/\/+$/, '')

  const secretKey = process.env.PAYSTACK_SECRET_KEY

  if (!secretKey) {
    console.error(
      'PAYSTACK_SECRET_KEY is not set. Add it to .env.local before running this script.',
    )
    process.exit(1)
  }

  // A sample charge.success event, shaped the way Paystack sends them.
  const payload = {
    event: 'charge.success',
    data: {
      id: 302961,
      reference,
      status: 'success',
      amount: amountKobo,
      currency: 'NGN',
      paid_at: new Date().toISOString(),
      transaction_id: 302961,
      customer: {
        id: 12345,
        email: 'farmer@example.com',
      },
    },
  }

  const rawBody = JSON.stringify(payload)

  // Paystack signs the raw body with the secret key.
  const signature = createHmac('sha512', secretKey)
    .update(rawBody, 'utf8')
    .digest('hex')

  const webhookUrl = `${appUrl}/api/paystack/webhook`

  // A signed charge.success really does mark a payment as paid, so the
  // script refuses to send one anywhere but the local machine unless it is
  // told to.
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(appUrl)

  if (!isLocal && !process.argv.includes('--force-production')) {
    console.error(
      `Refusing to send a signed charge.success event to ${appUrl}.`,
    )
    console.error(
      'This script is meant for the local webhook. Pass --force-production if you really mean to send it there.',
    )
    process.exit(1)
  }

  console.log(`Sending a signed charge.success event for ${reference}`)
  console.log(`To ${webhookUrl}`)

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-paystack-signature': signature,
    },
    body: rawBody,
  })

  console.log(`Answer: ${response.status} ${response.statusText}`)

  const answer = await response.text()

  if (answer) {
    console.log(answer)
  }

  if (!response.ok) {
    console.error('The webhook did not accept the event.')
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(
    `Could not send the test event: ${
      error instanceof Error ? error.message : 'unknown error'
    }`,
  )
  process.exit(1)
})
