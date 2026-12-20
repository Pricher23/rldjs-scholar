// Turns any error (database, file storage, sign-in, a dropped connection) into one of a few known
// problems, each with its own sentence in i18n.tsx (t.problems). The technical message goes to the
// browser console for whoever maintains the site; visitors and admins only see the sentence.

export type ProblemKey =
  | 'offline'
  | 'server'
  | 'signedOut'
  | 'notAdmin'
  | 'tooManyTries'
  | 'duplicate'
  | 'linked'
  | 'gone'
  | 'notSaved'
  | 'empty'
  | 'yearRange'
  | 'yearDigits'
  | 'number'
  | 'url'
  | 'fileTooBig'
  | 'fileType'
  | 'questionClosed'
  | 'answerByEditing'
  | 'answerEmpty'
  | 'samePerson'
  | 'samePassword'
  | 'weakPassword'
  | 'wrongLogin'
  | 'personGone'
  | 'unknown'

/** An error that already knows which problem it is. */
export class Problem extends Error {
  readonly key: ProblemKey
  constructor(key: ProblemKey, detail = '') {
    super(detail || key)
    this.name = 'Problem'
    this.key = key
  }
}

/** Messages raised on purpose by the database functions (supabase/migrations). */
const DATABASE_MESSAGES: Record<string, ProblemKey> = {
  'Only admins can do this.': 'notAdmin',
  'This work no longer exists. It may have been deleted.': 'gone',
  'This question has already been closed.': 'questionClosed',
  'This question is answered by editing the record.': 'answerByEditing',
  'Write an answer first.': 'answerEmpty',
  'A year is written with digits only, for example 1975.': 'yearDigits',
  'Choose two different people.': 'samePerson',
  'One of these people no longer exists.': 'personGone',
}

function read(error: unknown) {
  const e = (error && typeof error === 'object' ? error : {}) as Record<string, unknown>
  const message = typeof e.message === 'string' ? e.message : String(error ?? '')
  const code = typeof e.code === 'string' ? e.code : ''
  const status = Number(e.status ?? e.statusCode ?? 0)
  return { message, code, status }
}

export function problemOf(error: unknown): ProblemKey {
  if (error instanceof Problem) return error.key
  const { message, code, status } = read(error)

  if (DATABASE_MESSAGES[message]) return DATABASE_MESSAGES[message]
  // Sign-in and password errors (Supabase Auth codes)
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) return 'wrongLogin'
  if (code === 'same_password') return 'samePassword'
  if (code === 'weak_password') return 'weakPassword'
  if (/failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(message)) return 'offline'
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline'

  if (status === 429 || /rate limit|too many/i.test(message)) return 'tooManyTries'
  if (status === 401 || code === 'PGRST301' || code === 'PGRST302' || /jwt|refresh token|session (not found|missing)/i.test(message))
    return 'signedOut'
  if (code === '42501' || status === 403 || /row-level security|permission denied/i.test(message)) return 'notAdmin'

  if (status === 413 || /maximum allowed size|payload too large|too large/i.test(message)) return 'fileTooBig'
  if (/mime type|invalid_mime|not supported/i.test(message)) return 'fileType'

  if (code === '23505') return 'duplicate'
  if (code === '23503') return 'linked'
  if (code === '23502') return 'empty'
  if (code === '23514') {
    if (/year/.test(message)) return 'yearRange'
    if (/url/.test(message)) return 'url'
    if (/title|name/.test(message)) return 'empty'
    return 'number'
  }
  if (code === '22P02' || code === '22003') return 'number'
  if (code === 'P0002' || code === 'PGRST116') return 'gone'

  if (status >= 500 || /^PGRST0/.test(code)) return 'server'
  return 'unknown'
}

/** For load errors on public pages: the few problems worth telling a visitor apart. */
export function loadProblemOf(error: unknown): 'offline' | 'server' | 'unknown' {
  const key = problemOf(error)
  return key === 'offline' || key === 'server' ? key : 'unknown'
}

/** A newly published version of the site replaced the page's code while it was open. */
export function isOutdatedCode(error: unknown): boolean {
  return /dynamically imported module|importing a module script failed|error loading dynamically imported|chunkloaderror|unable to preload css/i.test(
    read(error).message,
  )
}
