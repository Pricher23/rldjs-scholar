import type { Person, Work } from '../lib/types'

// Real entries from the bibliography, with diacritics restored by hand for the specimen.
// The file attached to the dissertation is invented, to show how files look.

const jp = (id: string, familyName: string, givenName: string, birthYear?: number, deathYear?: number): Person => ({
  id,
  familyName,
  givenName,
  nameOrder: 'family_first',
  birthYear,
  deathYear,
})
const ro = (id: string, familyName: string, givenName: string, birthYear?: number, deathYear?: number): Person => ({
  id,
  familyName,
  givenName,
  nameOrder: 'given_first',
  birthYear,
  deathYear,
})

const abe = jp('abe-kobo', 'Abe', 'Kōbō', 1924, 1993)
const kawabata = jp('kawabata-yasunari', 'Kawabata', 'Yasunari', 1899, 1972)
const mishima = jp('mishima-yukio', 'Mishima', 'Yukio', 1925, 1970)
const sei: Person = { ...jp('sei-shonagon', 'Sei', 'Shōnagon'), datesNote: '966?–1025?' }
const tanizaki = jp('tanizaki-junichiro', 'Tanizaki', 'Jun’ichirō', 1886, 1965)
const levandovski = ro('levandovski-popa-magdalena', 'Levandovski-Popa', 'Magdalena')
const cionca = ro('cionca-stanca', 'Cionca', 'Stanca')
const hondru = ro('hondru-angela', 'Hondru', 'Angela')
const iliescu = ro('iliescu-mihaela', 'Iliescu', 'Mihaela')
const florea = ro('florea-flavius', 'Florea', 'Flavius')
const stoicescu = ro('stoicescu-passionaria', 'Stoicescu', 'Passionaria')
const pasca = ro('pasca-roman', 'Pașca', 'Roman', 1978)

export const stancaCionca = cionca

export const SAMPLE_WORKS: Work[] = [
  {
    publicId: 'RLDJS-0002',
    type: 'book',
    title: 'Femeia nisipurilor',
    originalTitle: 'Suna no onna',
    year: 1968,
    place: 'Bucharest',
    publisher: 'Editura pentru Literatură Universală',
    series: 'Meridiane',
    seriesNumber: '58',
    pages: '231',
    people: [
      { person: abe, role: 'author' },
      { person: levandovski, role: 'translator' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
  {
    publicId: 'RLDJS-0118',
    type: 'book',
    title: 'Țara zăpezilor',
    originalTitle: 'Yukiguni',
    year: 1974,
    place: 'Bucharest',
    publisher: 'Univers',
    pages: '159',
    notes: 'Foreword by Stanca Cionca',
    people: [
      { person: kawabata, role: 'author' },
      { person: cionca, role: 'translator' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
  {
    publicId: 'RLDJS-0141',
    type: 'journal_article',
    title: 'Marinarul alungat de valuri',
    originalTitle: 'Gogo no eikō',
    year: 1994,
    place: 'Bucharest',
    containerTitle: 'ARC',
    issue: '1-2',
    pageRange: '155-157',
    people: [
      { person: mishima, role: 'author' },
      { person: iliescu, role: 'translator' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
  {
    publicId: 'RLDJS-0099',
    type: 'book_chapter',
    title: 'Maestrul de go',
    originalTitle: 'Meijin',
    year: 1978,
    containerTitle: 'Cartea jocurilor',
    pageRange: '151-204',
    notes: 'Foreword by Doina Ciurea',
    people: [
      { person: kawabata, role: 'author' },
      { person: florea, role: 'translator' },
      { person: stoicescu, role: 'container_editor' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
  {
    publicId: 'RLDJS-0201',
    type: 'book',
    title: 'Însemnări de căpătâi',
    originalTitle: 'Makura no sōshi',
    year: 1977,
    place: 'Bucharest',
    publisher: 'Univers',
    pages: '287',
    notes: 'Translation and foreword by Stanca Cionca',
    people: [
      { person: sei, role: 'author' },
      { person: cionca, role: 'translator' },
    ],
    subjects: ['Prose (classical)', 'Zuihitsu'],
    files: [],
  },
  {
    publicId: 'RLDJS-0079',
    type: 'dissertation',
    title: 'Motivul ceremonialului nupțial și al ritualului funerar în literatura română și în literatura japoneză',
    year: 2000,
    place: 'Bucharest',
    publisher: 'Universitatea din București, Facultatea de Litere',
    pages: '308',
    notes: 'PhD Committee Chair: Prof. Dimitrie Păcurariu. Bibliography on pp. 293–308',
    people: [{ person: hondru, role: 'author' }],
    subjects: ['Literary Criticism'],
    files: [{ fileName: 'Hondru-2000-teza.pdf', mimeType: 'application/pdf', sizeBytes: 4_812_000 }],
  },
  {
    publicId: 'RLDJS-0080',
    type: 'book',
    title: 'Ghid de literatură japoneză',
    yearNote: '1999-2004',
    volumes: 2,
    place: 'Bucharest',
    publisher: 'Victor',
    isbn: '973-98826-6-8',
    people: [{ person: hondru, role: 'author' }],
    subjects: ['Literary Criticism'],
    files: [],
  },
  {
    publicId: 'RLDJS-0262',
    type: 'book',
    title: 'O pisică, un bărbat și două femei',
    originalTitle: 'Neko to Shōzō to futari no onna',
    year: 2006,
    place: 'Bucharest',
    publisher: 'Nemira',
    series: 'Babel',
    pages: '160',
    isbn: '973-569-852-8',
    notes: 'Foreword by Roman Pașca: „Jun’ichirō Tanizaki sau stilul, tradiția și modernitatea”',
    people: [
      { person: tanizaki, role: 'author' },
      { person: pasca, role: 'translator' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
]

/** The work shown on the specimen's work page. */
export const SAMPLE_WORK: Work = {
  publicId: 'RLDJS-0105',
  type: 'book',
  title: 'Maestrul de go',
  originalTitle: 'Meijin',
  year: 2007,
  place: 'Bucharest',
  publisher: 'Humanitas Fiction',
  series: 'Raftul Denisei',
  pages: '212',
  isbn: '978-973-50-1624-1',
  notes: 'Translation, foreword, notes and glossary by Flavius Florea',
  people: [
    { person: kawabata, role: 'author' },
    { person: florea, role: 'translator' },
  ],
  subjects: ['Prose (contemporary)'],
  files: [],
}

/** Stanca Cionca's works as translator, for the person page. */
export const CIONCA_TRANSLATIONS: Work[] = [
  SAMPLE_WORKS[1],
  SAMPLE_WORKS[4],
  {
    publicId: 'RLDJS-0147',
    type: 'book',
    title: 'După banchet',
    originalTitle: 'Utage no ato',
    year: 1979,
    place: 'Bucharest',
    publisher: 'Univers',
    series: 'Globus',
    seriesNumber: '319/4',
    pages: '222',
    people: [
      { person: mishima, role: 'author' },
      { person: cionca, role: 'translator' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
  {
    publicId: 'RLDJS-0124',
    type: 'book',
    title: 'Țara zăpezilor. Kyoto sau Tinerii îndrăgostiți din străvechiul oraș imperial',
    originalTitle: 'Yukiguni. Koto',
    year: 1995,
    place: 'Bucharest',
    publisher: 'Grai și Suflet – Cultura Națională',
    pages: '256',
    isbn: '973-9232-01-9',
    people: [
      { person: kawabata, role: 'author' },
      { person: cionca, role: 'translator' },
    ],
    subjects: ['Prose (contemporary)'],
    files: [],
  },
]

// Real counts from the spreadsheet (300 records once the stray row is removed).
export const STATS = { records: 300, firstYear: 1924, lastYear: 2010 }

export const TYPE_COUNTS = [
  { value: 'book', count: 208 },
  { value: 'journal_article', count: 47 },
  { value: 'edited_book', count: 28 },
  { value: 'dictionary', count: 7 },
  { value: 'book_chapter', count: 6 },
  { value: 'dissertation', count: 1 },
  { value: 'journal', count: 1 },
  { value: 'textbook', count: 1 },
  { value: 'cd_rom', count: 1 },
] as const

export const SUBJECT_COUNTS = [
  { value: 'Literary Criticism', count: 30 },
  { value: 'Japanese language', count: 22 },
  { value: 'Japan: History', count: 19 },
  { value: 'Japan: Civilization', count: 14 },
  { value: 'Textbooks', count: 10 },
  { value: 'Haiku', count: 9 },
  { value: 'Japan: Economy', count: 8 },
  { value: 'Essay', count: 7 },
]

// Counted from the Comments column, before review. Translations from Japanese are not marked
// in the spreadsheet, so the cleaning script will decide how to show them.
export const LANGUAGE_COUNTS = [
  { value: 'English', count: 16 },
  { value: 'German', count: 5 },
  { value: 'Russian', count: 5 },
  { value: 'French', count: 4 },
]
