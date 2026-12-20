// Loads the cleaned spreadsheet (data/out/*.csv) into a PGlite database, for the search checks.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NOT_NULL_TEXT, TABLES } from '../../data/tables.mjs'

export async function loadCsv(db, dir) {
  for (const { name: table } of TABLES) {
    const path = join(dir, `${table}.csv`)
    if (!existsSync(path)) continue
    const text = readFileSync(path, 'utf8')
    const columns = text.slice(0, text.indexOf('\n')).trim().split(',')
    const forced = (NOT_NULL_TEXT[table] ?? []).filter((c) => columns.includes(c))
    const options = ['FORMAT csv', 'HEADER true', forced.length ? `FORCE_NOT_NULL (${forced.join(', ')})` : '']
      .filter(Boolean)
      .join(', ')
    await db.query(`copy public.${table} (${columns.join(', ')}) from '/dev/blob' with (${options})`, [], {
      blob: new Blob([text]),
    })
  }
  await db.exec(
    "select setval('public.work_public_id_seq', (select max(substring(public_id from 7)::int) from public.works))",
  )
}
