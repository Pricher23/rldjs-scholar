import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { NameLang, Role, WorkType } from './types'

export type Lang = 'en' | 'ro'

const en = {
  nav: { search: 'Search', browse: 'Browse', about: 'About' },
  langSwitch: 'Interface language',
  search: {
    label: 'Search the bibliography',
    placeholder: 'Title, author, translator, journal, subject…',
    button: 'Search',
    results: (from: number, to: number, total: number) => `Results ${from}–${to} of ${total}`,
    sortBy: 'Sort by',
    sort: { relevance: 'Relevance', newest: 'Newest first', oldest: 'Oldest first', title: 'Title A–Z' },
    loading: 'Loading results…',
    empty: (q: string) => `No works match “${q}”.`,
    emptyHint: 'Check the spelling, or remove a filter. Diacritics and macrons are optional: kobo finds Kōbō.',
    error: 'The search could not be completed. Check your connection and try again.',
    retry: 'Try again',
    previous: 'Previous',
    next: 'Next',
    page: (n: number) => `Page ${n}`,
    matched: (lang: string, title: string) => `Found by its ${lang} title “${title}”`,
  },
  nameLang: { en: 'English', ja: 'Japanese', ro: 'Romanian' } satisfies Record<NameLang, string>,
  filters: {
    title: 'Filters',
    show: 'Filters',
    close: 'Close filters',
    type: 'Publication type',
    year: 'Year',
    yearFrom: 'From',
    yearTo: 'To',
    subject: 'Subject',
    translatedFrom: 'Translated from',
    hasFile: 'Only works with a file',
    clear: 'Clear all filters',
    apply: 'Show results',
  },
  workType: {
    book: 'Book',
    edited_book: 'Edited book',
    book_chapter: 'Book chapter',
    journal_article: 'Journal article',
    journal: 'Journal',
    dictionary: 'Dictionary',
    textbook: 'Textbook',
    dissertation: 'PhD dissertation',
    cd_rom: 'CD-ROM',
  } satisfies Record<WorkType, string>,
  role: {
    author: 'Author',
    translator: 'Translator',
    editor: 'Editor',
    container_editor: 'Editor of the volume',
    series_editor: 'Series editor',
    subject: 'Works about',
  } satisfies Record<Role, string>,
  entry: {
    translatedBy: 'Translated by',
    and: 'and',
    editedBy: 'Edited by',
    editedByInline: 'edited by',
    in: 'In',
    pp: 'pp.',
    no: 'no.',
    noDate: 'n.d.',
    openQuote: '“',
    closeQuote: '”',
  },
  work: {
    originalWork: 'Original work',
    originalWorks: 'Original works',
    otherEditions: 'Other Romanian editions of the same original',
    type: 'Type',
    year: 'Year',
    place: 'Place',
    publisher: 'Publisher',
    series: 'Series',
    edition: 'Edition',
    pages: 'Pages',
    journal: 'Journal',
    issue: 'Issue',
    pageRange: 'Pages',
    book: 'In',
    isbn: 'ISBN',
    issn: 'ISSN',
    translatedFrom: 'Translated from',
    notes: 'Notes',
    subjects: 'Subjects',
    recordId: 'Record',
    people: 'People',
    files: 'Files',
    noFiles: 'No files are available for this work.',
    read: 'Read',
    download: 'Download',
    howToGet: 'How to get a copy',
    cite: 'Cite this work',
  },
  cite: {
    button: 'Cite',
    title: 'Cite',
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied to the clipboard.',
    copyFailed: 'Could not copy. Select the text and copy it by hand.',
    loading: 'Preparing citations…',
    error: 'Citations could not be prepared. Reload the page and try again.',
    downloads: 'Download for a reference manager',
    note: 'Citations are in English. Check them against your style guide before submitting.',
  },
  file: { pdf: 'PDF' },
}

type Strings = typeof en

const ro: Strings = {
  nav: { search: 'Căutare', browse: 'Răsfoire', about: 'Despre' },
  langSwitch: 'Limba interfeței',
  search: {
    label: 'Caută în bibliografie',
    placeholder: 'Titlu, autor, traducător, revistă, subiect…',
    button: 'Caută',
    results: (from, to, total) => `Rezultatele ${from}–${to} din ${total}`,
    sortBy: 'Ordonează după',
    sort: { relevance: 'Relevanță', newest: 'Cele mai noi', oldest: 'Cele mai vechi', title: 'Titlu A–Z' },
    loading: 'Se încarcă rezultatele…',
    empty: (q) => `Nicio lucrare nu corespunde căutării „${q}”.`,
    emptyHint: 'Verificați ortografia sau eliminați un filtru. Diacriticele și macronul sunt opționale: kobo găsește Kōbō.',
    error: 'Căutarea nu a putut fi efectuată. Verificați conexiunea și încercați din nou.',
    retry: 'Încercați din nou',
    previous: 'Înapoi',
    next: 'Înainte',
    page: (n) => `Pagina ${n}`,
    matched: (lang, title) => `Găsit după titlul în ${lang} „${title}”`,
  },
  nameLang: { en: 'engleză', ja: 'japoneză', ro: 'română' },
  filters: {
    title: 'Filtre',
    show: 'Filtre',
    close: 'Închide filtrele',
    type: 'Tip de publicație',
    year: 'An',
    yearFrom: 'De la',
    yearTo: 'Până la',
    subject: 'Subiect',
    translatedFrom: 'Tradus din',
    hasFile: 'Doar lucrări cu fișier',
    clear: 'Șterge toate filtrele',
    apply: 'Arată rezultatele',
  },
  workType: {
    book: 'Carte',
    edited_book: 'Volum colectiv',
    book_chapter: 'Capitol de carte',
    journal_article: 'Articol de revistă',
    journal: 'Revistă',
    dictionary: 'Dicționar',
    textbook: 'Manual',
    dissertation: 'Teză de doctorat',
    cd_rom: 'CD-ROM',
  },
  role: {
    author: 'Autor',
    translator: 'Traducător',
    editor: 'Coordonator',
    container_editor: 'Coordonatorul volumului',
    series_editor: 'Coordonatorul colecției',
    subject: 'Lucrări despre',
  },
  entry: {
    translatedBy: 'Traducere de',
    and: 'și',
    editedBy: 'Ediție îngrijită de',
    editedByInline: 'ediție îngrijită de',
    in: 'În',
    pp: 'pp.',
    no: 'nr.',
    noDate: 'f.a.',
    openQuote: '„',
    closeQuote: '”',
  },
  work: {
    originalWork: 'Opera originală',
    originalWorks: 'Operele originale',
    otherEditions: 'Alte ediții românești ale aceleiași opere',
    type: 'Tip',
    year: 'An',
    place: 'Locul',
    publisher: 'Editura',
    series: 'Colecția',
    edition: 'Ediția',
    pages: 'Pagini',
    journal: 'Revista',
    issue: 'Numărul',
    pageRange: 'Paginile',
    book: 'În',
    isbn: 'ISBN',
    issn: 'ISSN',
    translatedFrom: 'Tradus din',
    notes: 'Note',
    subjects: 'Subiecte',
    recordId: 'Înregistrarea',
    people: 'Persoane',
    files: 'Fișiere',
    noFiles: 'Nu există fișiere disponibile pentru această lucrare.',
    read: 'Citește',
    download: 'Descarcă',
    howToGet: 'Cum obțineți un exemplar',
    cite: 'Citează această lucrare',
  },
  cite: {
    button: 'Citează',
    title: 'Citează',
    close: 'Închide',
    copy: 'Copiază',
    copied: 'Copiat în clipboard.',
    copyFailed: 'Copierea nu a reușit. Selectați textul și copiați-l manual.',
    loading: 'Se pregătesc citările…',
    error: 'Citările nu au putut fi pregătite. Reîncărcați pagina și încercați din nou.',
    downloads: 'Descarcă pentru un manager de referințe',
    note: 'Citările sunt în limba engleză. Verificați-le după ghidul de stil înainte de predare.',
  },
  file: { pdf: 'PDF' },
}

const STRINGS: Record<Lang, Strings> = { en, ro }
const STORAGE_KEY = 'lang'

function initialLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'ro' ? 'ro' : 'en'
  } catch {
    return 'en'
  }
}

interface I18n {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Strings
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = (next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Private browsing can block storage; the choice then lasts for this visit only.
    }
  }

  return <I18nContext.Provider value={{ lang, setLang, t: STRINGS[lang] }}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}
