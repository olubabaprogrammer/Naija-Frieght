// Responsive overflow check: opens the public pages at phone, tablet and
// desktop widths and fails when the page can scroll sideways. It also injects
// a fixture with very long unbroken strings (a 300-character message, a UUID,
// a long email) into the shared message component, a card and a badge, so the
// wrapping rules are tested even when the real page has short text.
//
// Run a built app first: `npm run build` then `npm start` (or `npm run dev`),
// then `npm run check:overflow`. The script uses Playwright with the installed
// Edge or Chrome browser (set PW_CHANNEL to override, e.g. chrome, msedge).

import { chromium, type Browser, type Page } from 'playwright'

const BASE_URL = process.env.CHECK_BASE_URL ?? 'http://localhost:3000'
const CHANNELS = process.env.PW_CHANNEL
  ? [process.env.PW_CHANNEL]
  : ['msedge', 'chrome']

const ROUTES = ['/', '/demo', '/login', '/signup']
const WIDTHS = [320, 375, 768, 1024, 1440]

const LONG_MESSAGE = 'A'.repeat(300)
const UUID = '123e4567-e89b-12d3-a456-426614174000'
const LONG_EMAIL = `${'verylongsegment'.repeat(8)}@example.com`

const FIXTURE = `
  <div id="overflow-fixture" style="max-width:100%">
    <div class="form-message form-message--error" role="alert">
      <span class="form-message__icon" aria-hidden="true">✕</span>
      <span class="form-message__text">${LONG_MESSAGE}</span>
    </div>
    <div class="form-message form-message--success" role="status">
      <span class="form-message__icon" aria-hidden="true">✓</span>
      <span class="form-message__text">${UUID} ${LONG_EMAIL}</span>
    </div>
    <div class="card">
      <p>${UUID}</p>
      <p>${LONG_EMAIL}</p>
    </div>
    <span class="badge">${UUID}</span>
  </div>
`

type Overflow = {
  selector: string
  text: string
  right: number
  width: number
}

async function launch(): Promise<{ browser: Browser; channel: string }> {
  let lastError: unknown = null

  for (const channel of CHANNELS) {
    try {
      const browser = await chromium.launch({ channel })
      return { browser, channel }
    } catch (error) {
      lastError = error
    }
  }

  throw new Error(
    `Could not launch a browser. Tried: ${CHANNELS.join(', ')}. ` +
      `Set PW_CHANNEL or install one. ${String(lastError)}`,
  )
}

async function measure(page: Page): Promise<Overflow[]> {
  return page.evaluate(() => {
    const root = document.documentElement
    const limit = root.clientWidth
    const found: Overflow[] = []

    for (const element of Array.from(document.body.querySelectorAll('*'))) {
      const rect = element.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) continue
      if (rect.right <= limit + 1 && rect.left >= -1) continue
      if (element.closest('.leaflet-container')) continue

      const tag = element.tagName.toLowerCase()
      const id = element.id ? `#${element.id}` : ''
      const classes = element.className
        ? `.${String(element.className).trim().split(/\s+/).join('.')}`
        : ''

      found.push({
        selector: `${tag}${id}${classes}`,
        text: (element.textContent ?? '').trim().slice(0, 60),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
      })
    }

    return found
  })
}

async function injectFixture(page: Page) {
  await page.evaluate((html) => {
    const host = document.querySelector('#main-content') ?? document.body
    host.insertAdjacentHTML('beforeend', html)
  }, FIXTURE)
}

async function removeFixture(page: Page) {
  await page.evaluate(() => {
    document.querySelector('#overflow-fixture')?.remove()
  })
}

async function main() {
  const { browser, channel } = await launch()
  console.log(`Using browser channel: ${channel}`)
  console.log(`Base URL: ${BASE_URL}`)

  let failures = 0

  try {
    for (const width of WIDTHS) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
      })
      const page = await context.newPage()

      for (const route of ROUTES) {
        const url = `${BASE_URL}${route}`

        try {
          await page.goto(url, {
            waitUntil: 'networkidle',
            timeout: 30_000,
          })
        } catch {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
        }

        const before = await page.evaluate(() => {
          const root = document.documentElement
          return {
            scrollWidth: root.scrollWidth,
            clientWidth: root.clientWidth,
          }
        })

        const pageOverflow =
          before.scrollWidth > before.clientWidth
            ? await measure(page)
            : []

        // The static landing page at "/" does not load app/globals.css, so
        // only run the Next.js app's component wrapping fixture on app routes.
        let fixtureOverflow: Overflow[] = []
        if (route !== '/') {
          await injectFixture(page)
          const afterFixture = await page.evaluate(() => {
            const root = document.documentElement
            return {
              scrollWidth: root.scrollWidth,
              clientWidth: root.clientWidth,
            }
          })
          fixtureOverflow =
            afterFixture.scrollWidth > afterFixture.clientWidth
              ? await measure(page)
              : []
          await removeFixture(page)
        }

        const overflow = [...pageOverflow, ...fixtureOverflow]

        if (overflow.length === 0) {
          console.log(`  ok   ${width}px ${route}`)
          continue
        }

        failures += 1
        console.error(`  FAIL ${width}px ${route}`)
        console.error(
          `       scrollWidth ${before.scrollWidth} > clientWidth ${before.clientWidth}`,
        )

        for (const item of overflow.slice(0, 10)) {
          console.error(
            `       ${item.selector} (right ${item.right}, width ${item.width}) "${item.text}"`,
          )
        }
      }

      await context.close()
    }
  } finally {
    await browser.close()
  }

  if (failures > 0) {
    console.error(`\n${failures} check(s) failed.`)
    process.exit(1)
  }

  console.log('\nNo horizontal overflow at any checked width.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
