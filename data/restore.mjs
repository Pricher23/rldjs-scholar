// Puts a backup made by data/backup.mjs back into the Supabase project.
//
//   npm run restore -- data/backups/2027-03-01_18-30-05              into an empty project
//   npm run restore -- data/backups/2027-03-01_18-30-05 --replace    replace what the site holds now
//
// With --replace, the current state is first saved as a new backup, so a restore can be undone.
// Sign-in accounts are not in backups: in a new project, create the admin accounts first (README),
// then make them admins again. Admin roles of accounts that do not exist here are skipped.

import { createClient } from '@supabase/supabase-js'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BACKUP_TABLES, BUCKET } from './tables.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const replace = args.includes('--replace')
const source = args.find((a) => !a.startsWith('--'))

function fail(message) {
  console.error(`\nRestore stopped: ${message}`)
  process.exit(1)
}

if (!source) fail('say which backup to restore, for example: npm run restore -- data/backups/2027-03-01_18-30-05')
const folder = resolve(source)
if (!existsSync(join(folder, 'manifest.json'))) fail(`${source} is not a backup folder (it has no manifest.json).`)
const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))

if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'))
const url = process.env.VITE_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
if (!url || !secret) fail('set VITE_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first (see .env.example).')
const supabase = createClient(url, secret, { auth: { persistSession: false } })

console.log(`Backup made ${manifest.madeAt} from ${manifest.project}: ${manifest.rows.works} works, ${manifest.files} files.`)
console.log(`Restoring into ${new URL(url).hostname}.\n`)

// ── Is the project empty? ───────────────────────────────────────────────────
const current = {}
for (const table of ['works', 'people', 'subjects', 'work_files']) {
  const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true })
  if (error) fail(`could not reach the database: ${error.message}`)
  current[table] = count
}
const holdsData = Object.values(current).some((n) => n > 0)
if (holdsData && !replace) {
  fail(
    `the site already holds ${current.works} works and ${current.work_files} uploaded file(s). ` +
      'Run again with --replace to swap them for the backup (the current state is saved first).',
  )
}

if (holdsData) {
  console.log('Saving the current state first, so this restore can be undone…\n')
  const saved = spawnSync(process.execPath, [join(root, 'data', 'backup.mjs')], { stdio: 'inherit' })
  if (saved.status !== 0) fail('the safety backup did not finish, so nothing was changed.')
  console.log('\nRemoving the current records and files…')
  // Deleting a work also deletes its links, files' records, names and questions; then the rest.
  for (const table of ['works', 'people', 'institutions', 'subjects', 'original_works', 'other_names', 'review_items']) {
    const { error } = await supabase.from(table).delete().not('id', 'is', null)
    if (error) fail(`could not clear ${table}: ${error.message}. The safety backup above holds everything; restore it to go back.`)
  }
  const stored = await supabase.storage.from(BUCKET).list('', { limit: 1000 })
  for (const entry of stored.data ?? []) {
    const inside = await supabase.storage.from(BUCKET).list(entry.name, { limit: 1000 })
    const paths = (inside.data ?? []).map((f) => `${entry.name}/${f.name}`)
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
  }
}

// ── Accounts that exist in this project ─────────────────────────────────────
const users = new Set()
for (let page = 1; ; page++) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
  if (error) fail(`could not list the accounts: ${error.message}`)
  data.users.forEach((u) => users.add(u.id))
  if (data.users.length < 1000) break
}

// ── Tables ──────────────────────────────────────────────────────────────────
for (const { name, key } of BACKUP_TABLES) {
  const path = join(folder, 'tables', `${name}.json`)
  if (!existsSync(path)) continue
  let rows = JSON.parse(readFileSync(path, 'utf8'))
  if (name === 'review_items') rows = rows.map((r) => (r.resolved_by && !users.has(r.resolved_by) ? { ...r, resolved_by: null } : r))
  if (name === 'user_roles') {
    const skipped = rows.filter((r) => !users.has(r.user_id)).length
    rows = rows.filter((r) => users.has(r.user_id))
    if (skipped) console.log(`(${skipped} admin role${skipped === 1 ? '' : 's'} skipped: that account does not exist in this project)`)
  }
  for (let start = 0; start < rows.length; start += 500) {
    const { error } = await supabase.from(name).upsert(rows.slice(start, start + 500), { onConflict: key })
    if (error) fail(`loading ${name} failed: ${error.message}`)
  }
  console.log(`${name.padEnd(18)} ${rows.length}`)
}

// ── Files ───────────────────────────────────────────────────────────────────
const fileRows = JSON.parse(readFileSync(join(folder, 'tables', 'work_files.json'), 'utf8'))
let missing = 0
for (const file of fileRows) {
  const local = join(folder, 'files', file.storage_path)
  if (!existsSync(local)) {
    missing++
    continue
  }
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(file.storage_path, readFileSync(local), { contentType: file.mime_type, upsert: true })
  if (error) fail(`uploading ${file.file_name} failed: ${error.message}`)
}
console.log(`${'files'.padEnd(18)} ${fileRows.length - missing}${missing ? ` (${missing} missing from the backup folder)` : ''}`)

const { error } = await supabase.rpc('sync_work_public_id_seq')
if (error) fail(`restored, but could not update the record numbering: ${error.message}`)
console.log('\nDone. New works will continue the RLDJS numbering.')
