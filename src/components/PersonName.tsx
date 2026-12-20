import type { Person } from '../lib/types'

/**
 * A person's name with the family name marked up, so the family name can be styled
 * (for example in small caps) without changing the order the data gives.
 */
export function PersonName({ person, inverted = false }: { person: Person; inverted?: boolean }) {
  const family = <span className="family-name">{person.familyName}</span>
  if (person.nameOrder === 'family_first') {
    return (
      <>
        {family} {person.givenName}
      </>
    )
  }
  if (inverted) {
    return (
      <>
        {family}, {person.givenName}
      </>
    )
  }
  return (
    <>
      {person.givenName} {family}
    </>
  )
}
