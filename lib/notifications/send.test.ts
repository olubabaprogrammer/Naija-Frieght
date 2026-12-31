// Unit tests for emptying the SMS queue, with a fake database and a fake Termii.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn() }))

vi.mock('@/lib/supabase/admin', () => ({
  getAdminClient: () => ({
    rpc: mocks.rpc,
    from: () => ({
      update: (values: unknown) => ({
        eq: async (_column: string, id: string) => {
          mocks.update(id, values)
          return { error: null }
        },
      }),
    }),
  }),
}))

import { POST } from '@/app/api/notifications/send/route'
import { sendPendingNotifications } from './send'

const notification = {
  id: 'n-1',
  kind: 'accepted',
  attempts: 1,
  phone: '08031234567',
  origin: 'Kano',
  destination: 'Lagos',
  auto_approve_at: null,
}

const fetchMock = vi.fn()

function answer(status: number, body: unknown) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe('sendPendingNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('TERMII_API_KEY', 'key')
    vi.stubEnv('TERMII_BASE_URL', 'https://termii.test/')
    vi.stubEnv('TERMII_SENDER_ID', 'NaijaFrt')
    vi.stubEnv('TERMII_CHANNEL', '')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.rpc.mockResolvedValue({ data: [notification], error: null })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends a message and marks it as sent', async () => {
    answer(200, { code: 'ok' })

    expect(await sendPendingNotifications()).toEqual({ sent: 1, failed: 0, skipped: 0 })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://termii.test/api/sms/send')
    expect(JSON.parse(init.body)).toMatchObject({
      to: '2348031234567',
      from: 'NaijaFrt',
      channel: 'dnd',
      type: 'plain',
    })
    expect(mocks.update).toHaveBeenCalledWith('n-1', expect.objectContaining({ status: 'sent' }))
  })

  it.each([
    [1, 'pending'],
    [3, 'failed'],
  ])('after failed try %i the message is %s', async (attempts, status) => {
    mocks.rpc.mockResolvedValue({ data: [{ ...notification, attempts }], error: null })
    answer(400, { message: 'Insufficient balance' })

    expect((await sendPendingNotifications()).failed).toBe(1)
    expect(mocks.update).toHaveBeenCalledWith('n-1', {
      status,
      error: 'Termii answered 400: Insufficient balance',
    })
  })

  it('skips a number that is not a Nigerian mobile', async () => {
    mocks.rpc.mockResolvedValue({ data: [{ ...notification, phone: '+447911123456' }], error: null })

    expect((await sendPendingNotifications()).skipped).toBe(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('leaves the queue alone when SMS is not set up', async () => {
    vi.stubEnv('TERMII_API_KEY', '')

    await sendPendingNotifications()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it.each([
    ['', 'Bearer ', 401],
    ['secret', 'Bearer wrong', 401],
    ['secret', 'Bearer secret', 200],
  ])('with the secret "%s" the route answers "%s" with %i', async (secret, header, status) => {
    vi.stubEnv('CRON_SECRET', secret)
    answer(200, { code: 'ok' })

    const response = await POST(
      new Request('http://localhost/api/notifications/send', {
        method: 'POST',
        headers: { authorization: header },
      }),
    )

    expect(response.status).toBe(status)
    expect(fetchMock).toHaveBeenCalledTimes(status === 200 ? 1 : 0)
  })
})
