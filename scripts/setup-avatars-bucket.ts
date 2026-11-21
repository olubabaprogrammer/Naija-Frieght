// Creates or updates the public avatar bucket from .env.local. It is
// idempotent, prints the bucket settings afterwards, and never prints the
// service-role key. The storage policies are applied by the migration in the
// Supabase SQL editor, because only SQL can write them.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { AVATAR_BUCKET } from '../lib/avatar/constants'
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
} from '../lib/avatar/validate'

function findProjectRoot(): string {
  let folder = process.cwd()

  for (let step = 0; step < 10; step += 1) {
    if (existsSync(join(folder, '.env.local'))) return folder

    const parent = dirname(folder)

    if (parent === folder) break

    folder = parent
  }

  return process.cwd()
}

function readEnvFile(path: string): Record<string, string> {
  const values: Record<string, string> = {}

  let content: string

  try {
    content = readFileSync(path, 'utf8')
  } catch {
    return values
  }

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()

    if (!trimmed || trimmed.startsWith('#')) continue

    const separator = trimmed.indexOf('=')

    if (separator === -1) continue

    const key = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    values[key] = value
  }

  return values
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function projectRefFromUrl(url: string): string | null {
  let parsed: URL

  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  if (parsed.protocol !== 'https:') return null

  const host = parsed.hostname
  const isSupabaseHost =
    host.endsWith('.supabase.co') ||
    host.endsWith('.supabase.in') ||
    host.endsWith('.supabase.net')

  if (!isSupabaseHost) return null

  const ref = host.split('.')[0]

  return /^[a-z0-9-]+$/.test(ref) ? ref : null
}

function projectRefFromKey(key: string): string | null {
  const parts = key.split('.')

  if (parts.length !== 3) return null

  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    ) as { ref?: string }

    return typeof payload.ref === 'string' ? payload.ref : null
  } catch {
    return null
  }
}

const projectRoot = findProjectRoot()

async function main() {
  const envLocal = readEnvFile(join(projectRoot, '.env.local'))

  const localUrl = envLocal.NEXT_PUBLIC_SUPABASE_URL

  if (!localUrl) {
    fail(
      'NEXT_PUBLIC_SUPABASE_URL is missing from .env.local. Refusing to create the avatar bucket without a project URL.',
    )
  }

  const overrideUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (overrideUrl && overrideUrl !== localUrl) {
    fail(
      'The Supabase URL of the environment is not the one of .env.local. Refusing to touch another project.',
    )
  }

  const projectRef = projectRefFromUrl(localUrl)

  if (!projectRef) {
    fail(
      'The Supabase URL of .env.local does not look like a Supabase project. Refusing to run.',
    )
  }

  const serviceRoleKey =
    envLocal.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!serviceRoleKey) {
    fail(
      'SUPABASE_SERVICE_ROLE_KEY is not in .env.local. Add it (Dashboard -> Project Settings -> API -> service_role) and run npm run setup:avatars again.',
    )
  }

  const keyRef = projectRefFromKey(serviceRoleKey)

  if (keyRef && keyRef !== projectRef) {
    fail(
      `The service-role key belongs to the project ${keyRef}, not to ${projectRef}. Refusing to run.`,
    )
  }

  const supabase = createClient(localUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  const settings = {
    public: true,
    fileSizeLimit: MAX_AVATAR_BYTES,
    allowedMimeTypes: [...ALLOWED_AVATAR_TYPES],
  }

  console.log(`Setting up the "${AVATAR_BUCKET}" bucket in ${localUrl}`)

  const { data: buckets, error: listError } = await supabase.storage.listBuckets()

  if (listError) {
    fail(`Could not list the buckets: ${listError.message}`)
  }

  const existing = (buckets ?? []).find((bucket) => bucket.name === AVATAR_BUCKET)

  if (existing) {
    console.log(`The bucket "${AVATAR_BUCKET}" already exists. Updating its settings.`)

    const { error } = await supabase.storage.updateBucket(AVATAR_BUCKET, settings)

    if (error) {
      fail(`Could not update the bucket "${AVATAR_BUCKET}": ${error.message}`)
    }
  } else {
    console.log(`The bucket "${AVATAR_BUCKET}" does not exist. Creating it.`)

    const { error } = await supabase.storage.createBucket(
      AVATAR_BUCKET,
      settings,
    )

    if (error) {
      fail(`Could not create the bucket "${AVATAR_BUCKET}": ${error.message}`)
    }
  }

  const { data: after, error: afterError } =
    await supabase.storage.listBuckets()

  if (afterError) {
    fail(`Could not list the buckets after setup: ${afterError.message}`)
  }

  const bucket = (after ?? []).find((item) => item.name === AVATAR_BUCKET)

  if (!bucket) {
    fail(`The bucket "${AVATAR_BUCKET}" is still missing after setup.`)
  }

  console.log(`Bucket "${AVATAR_BUCKET}" exists.`)
  console.log(`  public: ${bucket.public}`)
  console.log(
    `  file size limit: ${bucket.file_size_limit ?? 'none'} bytes (2 MB target: ${MAX_AVATAR_BYTES})`,
  )
  console.log(
    `  allowed types: ${(bucket.allowed_mime_types ?? []).join(', ') || 'all'}`,
  )
  console.log(
    'The storage policies still have to be applied with supabase/migrations/009_avatars.sql in the Supabase SQL editor.',
  )
}

main().catch((error) => {
  console.error(
    `Could not set up the avatar bucket: ${
      error instanceof Error ? error.message : 'unknown error'
    }`,
  )
  process.exit(1)
})
