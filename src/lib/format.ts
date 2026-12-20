import type { Person, Role, Work } from './types'

/** Name as it is read: "Abe Kōbō" for Japanese names, "Stanca Cionca" otherwise. */
export function displayName(p: Person): string {
  return p.nameOrder === 'family_first' ? `${p.familyName} ${p.givenName}` : `${p.givenName} ${p.familyName}`
}

/** Name at the start of a bibliography entry: family name first in every case. */
export function sortName(p: Person): string {
  return p.nameOrder === 'family_first' ? `${p.familyName} ${p.givenName}` : `${p.familyName}, ${p.givenName}`
}

export function lifeDates(p: Person): string | undefined {
  if (p.datesNote) return p.datesNote
  if (!p.birthYear && !p.deathYear) return undefined
  return `${p.birthYear ?? ''}–${p.deathYear ?? ''}`
}

export function peopleWithRole(work: Work, role: Role): Person[] {
  return work.people.filter((wp) => wp.role === role).map((wp) => wp.person)
}

/** "26-29" → "26–29". */
export function enDash(range: string): string {
  return range.replace(/\s*-\s*/g, '–')
}

export function joinNames(names: string[], and: string): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Lowercase without diacritics, for matching what someone types: "simandan" finds "Șimandan". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}
