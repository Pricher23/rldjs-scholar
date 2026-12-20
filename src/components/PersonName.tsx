import type { Person } from '../lib/types'

/** "Abe Kōbō" for Japanese names, "Stanca Cionca" otherwise; inverted gives "Cionca, Stanca". */
export function PersonName({ person, inverted = false }: { person: Person; inverted?: boolean }) {
  if (person.nameOrder === 'family_first') return <>{`${person.familyName} ${person.givenName}`}</>
  if (inverted) return <>{`${person.familyName}, ${person.givenName}`}</>
  return <>{`${person.givenName} ${person.familyName}`}</>
}
