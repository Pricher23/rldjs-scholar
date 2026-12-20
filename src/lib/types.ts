export type WorkType =
  | 'book'
  | 'edited_book'
  | 'book_chapter'
  | 'journal_article'
  | 'journal'
  | 'dictionary'
  | 'textbook'
  | 'dissertation'
  | 'cd_rom'

export type Role = 'author' | 'translator' | 'editor' | 'container_editor' | 'series_editor'

export type NameOrder = 'family_first' | 'given_first'

export interface Person {
  id: string
  familyName: string
  givenName: string
  nameOrder: NameOrder
  birthYear?: number
  deathYear?: number
  datesNote?: string
}

export interface WorkPerson {
  person: Person
  role: Role
}

export interface WorkFile {
  fileName: string
  mimeType: string
  sizeBytes: number
}

export interface Work {
  publicId: string
  type: WorkType
  title: string
  originalTitle?: string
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
  people: WorkPerson[]
  subjects: string[]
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
