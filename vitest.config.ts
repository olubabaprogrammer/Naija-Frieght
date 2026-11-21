// Vitest configuration: runs the unit tests in lib/ and ignores the build output.

import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// The 'server-only' package throws when it is imported outside a React
// Server Component. Vitest runs in plain Node, so it is pointed at the empty
// build of the package, which is what a server bundle resolves to as well.
const serverOnlyEmpty = fileURLToPath(
  new URL('./node_modules/server-only/empty.js', import.meta.url),
)

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
      'server-only': serverOnlyEmpty,
    },
  },
  test: {
    environment: 'node',
    include: ['lib/**/*.test.ts'],
    exclude: ['node_modules', '.next'],
  },
})
