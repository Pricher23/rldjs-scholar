// Loads the cleaned spreadsheet (data/out/*.csv, made by data/clean.py) into the Supabase project.
//
//   node data/import.mjs             first import into an empty database
//   node data/import.mjs --replace   delete the earlier import and load the spreadsheet again
//                                    (only before the teacher has started working on the site)
//
// Needs VITE_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local. The secret key bypasses the
// access rules, so it stays on this computer: never in the browser, never in git.
//
// Once the teacher has started editing on the site, the site is the only source of truth and this
// script refuses to run: loading the spreadsheet again would undo their work.

import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NOT_NULL_TEXT, TABLES } from './tables.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'data', 'out')
const replace = process.argv.includes('--replace')

function fail(message) {
  console.error(message)
  process.exit(1)
}

/** RFC 4180 CSV, as Python's csv module writes it. Returns one object per row. */
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  const [header, ...body] = rows
  return body.filter((r) => r.length > 1 || r[0]).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])))
}

if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'))
const url = process.env.VITE_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
if (!url || !secret) fail('Set VITE_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first (see .env.example).')
if (!existsSync(join(outDir, 'works.csv'))) fail('No data/out/works.csv. Run data/clean.py first.')

const supabase = createClient(url, secret, { auth: { persistSession: false } })

// Refuse to overwrite the teacher's work.
const reviewed = await supabase.from('review_items').select('id', { count: 'exact', head: true }).neq('status', 'open')
if (reviewed.error) fail(`Could not reach the database: ${reviewed.error.message}`)
if (reviewed.count > 0) {
  fail(`The teacher has already resolved ${reviewed.count} review items on the site. Importing again would undo that work, so nothing was changed.`)
}
const files = await supabase.from('work_files').select('id', { count: 'exact', head: true })
if (files.count > 0) {
  fail(`The site already holds ${files.count} uploaded files. Importing again would remove them from their records, so nothing was changed.`)
}
const existing = await supabase.from('works').select('id', { count: 'exact', head: true })
if (existing.count > 0 && !replace) {
  fail(`The database already holds ${existing.count} works. Run with --replace to delete them and load the spreadsheet again.`)
}
if (existing.count > 0) {
  // Deleting a work also deletes its links, names and review items; then the rest.
  for (const table of ['works', 'people', 'institutions', 'subjects', 'original_works', 'other_names', 'review_items']) {
    const { error } = await supabase.from(table).delete().not('id', 'is', null)
    if (error) fail(`Could not clear ${table}: ${error.message}`)
  }
  console.log(`Removed the earlier import (${existing.count} works).`)
}

for (const { name, key } of TABLES) {
  const path = join(outDir, `${name}.csv`)
  if (!existsSync(path)) continue
  const keepEmpty = new Set(NOT_NULL_TEXT[name] ?? [])
  const rows = parseCsv(readFileSync(path, 'utf8')).map((row) =>
    Object.fromEntries(Object.entries(row).map(([col, value]) => [col, value === '' && !keepEmpty.has(col) ? null : value])),
  )
  for (let start = 0; start < rows.length; start += 500) {
    const { error } = await supabase.from(name).upsert(rows.slice(start, start + 500), { onConflict: key })
    if (error) fail(`Loading ${name} failed: ${error.message}`)
  }
  console.log(`${name.padEnd(18)} ${rows.length}`)
}

const { error } = await supabase.rpc('sync_work_public_id_seq')
if (error) fail(`Loaded, but could not update the record numbering: ${error.message}`)
console.log('Done. New works will continue the RLDJS numbering.')
