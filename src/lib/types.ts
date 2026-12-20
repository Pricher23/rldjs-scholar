// The shapes the interface works with. src/lib/api.ts builds them from database rows,
// whose raw types are generated into database.types.ts (npm run db:types).

import type { Database } from './database.types'

type Enums = Database['public']['Enums']

export type WorkType = Enums['work_type']
export type Role = Enums['person_role']
export type NameOrder = Enums['name_order']
/** Language of an alternative name: English, Japanese script, Romanian. */
export type NameLang = Enums['name_lang']

export interface OtherName {
  name: string
  lang: NameLang
}

export interface Person {
  id: string
  familyName: string
  givenName: string
  nameOrder: NameOrder
  birthYear?: number
  deathYear?: number
  datesNote?: string
  otherNames: OtherName[]
}

export interface WorkPerson {
  person: Person
  role: Role
}

export interface Subject {
  id: string
  name: string
}

export interface Institution {
  id: string
  name: string
  role: string
}

export interface WorkFile {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  storagePath: string
  rightsNote?: string
}

/**
 * The Japanese original a Romanian work translates. Every Romanian edition links to it,
 * so a title added here once (an English title, the Japanese script) is found from all of them.
 */
export interface OriginalWork {
  id: string
  /** Romanized title, as the bibliography writes it: "Meijin". */
  title: string
  otherTitles: OtherName[]
}

export interface Work {
  id: string
  publicId: string
  type: WorkType
  title: string
  /** Titles of this work itself in other languages (most works get theirs through the original). */
  otherTitles: OtherName[]
  originals: OriginalWork[]
  year?: number
  yearNote?: string
  edition?: string
  volumes?: number
  place?: string
  publisher?: string
  series?: string
  seriesNumber?: string
  pages?: string
  containerTitle?: string
  issue?: string
  pageRange?: string
  isbn?: string
  issn?: string
  translatedFrom?: string
  url?: string
  notes?: string
  contents?: string
  people: WorkPerson[]
  institutions: Institution[]
  subjects: Subject[]
  files: WorkFile[]
}

/** Works whose title is set in italics; the rest are parts of something bigger and get quotes. */
export const STANDALONE_TYPES: ReadonlySet<WorkType> = new Set([
  'book',
  'edited_book',
  'journal',
  'dictionary',
  'textbook',
  'dissertation',
  'cd_rom',
])

/** The order people are listed in: on a work page, and as sections on a person's page. */
export const ROLE_ORDER: Role[] = ['author', 'translator', 'editor', 'container_editor', 'series_editor', 'subject']
