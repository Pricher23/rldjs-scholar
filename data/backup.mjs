// Saves everything on the site to this computer: every table, and every uploaded file.
//
//   npm run backup
//
// Writes data/backups/<date and time>/ (not in git: it holds the private notes and the files):
//   tables/<table>.json   every row of every table
//   files/<path>          every uploaded PDF and image, at its storage path
//   manifest.json         when it was made, from which project, and how many rows and files
//
// Put it back with data/restore.mjs. Needs VITE_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.
// Sign-in accounts and passwords are not included: Supabase does not hand those out.

import { createClient } from '@supabase/supabase-js'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BACKUP_TABLES, BUCKET } from './tables.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function fail(message) {
  console.error(`\nBackup failed: ${message}`)
  process.exit(1)
}

if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'))
const url = process.env.VITE_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
if (!url || !secret) fail('set VITE_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first (see .env.example).')
const supabase = createClient(url, secret, { auth: { persistSession: false } })

// For example 2027-03-01_18-30-05 (UTC). Never reuses a folder, so no backup is ever overwritten.
const stamp = new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-')
const folder = join(root, 'data', 'backups', stamp)
if (existsSync(folder)) fail(`data/backups/${stamp}/ already exists. Wait a second and run it again.`)
mkdirSync(join(folder, 'tables'), { recursive: true })
console.log(`Saving to data/backups/${stamp}/\n`)

// ── Tables ──────────────────────────────────────────────────────────────────
const counts = {}
for (const { name, key } of BACKUP_TABLES) {
  const rows = []
  // The API returns at most 1000 rows per request: read in pages, in a fixed order.
  for (let from = 0; ; from += 1000) {
    let query = supabase.from(name).select('*')
    for (const column of key.split(',')) query = query.order(column)
    const { data, error } = await query.range(from, from + 999)
    if (error) fail(`could not read ${name}: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
  }
  writeFileSync(join(folder, 'tables', `${name}.json`), JSON.stringify(rows, null, 1))
  counts[name] = rows.length
  console.log(`${name.padEnd(18)} ${rows.length}`)
}

// ── Files ───────────────────────────────────────────────────────────────────
// Storage lists one folder level at a time: one folder per work, holding its files.
async function listAll(prefix = '') {
  const found = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    if (error) fail(`could not list the stored files: ${error.message}`)
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name
      if (item.id === null) found.push(...(await listAll(path)))
      else found.push(path)
    }
    if (data.length < 1000) break
  }
  return found
}

const paths = await listAll()
let bytes = 0
for (const path of paths) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path)
  if (error) fail(`could not download ${path}: ${error.message}`)
  const content = Buffer.from(await data.arrayBuffer())
  mkdirSync(dirname(join(folder, 'files', path)), { recursive: true })
  writeFileSync(join(folder, 'files', path), content)
  bytes += content.length
}
console.log(`${'files'.padEnd(18)} ${paths.length} (${(bytes / 1024 / 1024).toFixed(1)} MB)`)

writeFileSync(
  join(folder, 'manifest.json'),
  JSON.stringify({ madeAt: new Date().toISOString(), project: new URL(url).hostname, rows: counts, files: paths.length, fileBytes: bytes }, null, 2),
)
console.log(`\nDone. Keep a copy of data/backups/${stamp}/ somewhere other than this computer too (a USB stick, a private cloud folder).`)
