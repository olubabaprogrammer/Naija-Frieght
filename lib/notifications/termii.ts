// Sends one SMS through Termii (https://developers.termii.com/messaging-api).

import 'server-only'

type TermiiConfig = {
  apiKey: string
  baseUrl: string
  senderId: string
  channel: string
}

// Null when SMS is not set up: the app then works as before, without texts.
export function getTermiiConfig(): TermiiConfig | null {
  const apiKey = process.env.TERMII_API_KEY
  const baseUrl = process.env.TERMII_BASE_URL
  const senderId = process.env.TERMII_SENDER_ID

  if (!apiKey || !baseUrl || !senderId) return null

  return {
    apiKey,
    baseUrl: baseUrl.replace(/\/+$/, ''),
    senderId,
    // The route for transactional messages. It has to be activated by Termii.
    channel: process.env.TERMII_CHANNEL || 'dnd',
  }
}

export async function sendSms(
  config: TermiiConfig,
  to: string,
  text: string,
): Promise<void> {
  const response = await fetch(`${config.baseUrl}/api/sms/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: config.apiKey,
      to,
      from: config.senderId,
      sms: text,
      type: 'plain',
      channel: config.channel,
    }),
    signal: AbortSignal.timeout(10_000),
  })

  const result = (await response.json().catch(() => null)) as {
    code?: string
    message?: string
  } | null

  if (!response.ok || result?.code !== 'ok') {
    throw new Error(
      `Termii answered ${response.status}: ${result?.message ?? 'no message'}`,
    )
  }
}
