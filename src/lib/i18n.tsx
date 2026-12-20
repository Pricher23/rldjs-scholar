import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ProblemKey } from './errors'
import type { NameLang, Role, WorkType } from './types'

export type Lang = 'en' | 'ro'

const en = {
  nav: { search: 'Search', about: 'About' },
  langSwitch: 'Interface language',
  skipLink: 'Skip to content',
  states: {
    loading: 'Loading…',
    error: 'This page could not be loaded. Try again in a moment.',
    offline: 'You seem to be offline. The page will load by itself when the connection is back.',
    server: 'The database is not answering right now. Try again in a minute.',
    retry: 'Try again',
    offlineBanner: 'You are offline. What is already on screen still works; searching needs a connection.',
    filesError: 'The links to these files could not be prepared. Reload the page to try again.',
    fileMissing: 'This file is not available at the moment.',
    homeCounts: 'The record counts could not be loaded. Searching still works.',
  },
  crash: {
    title: 'Something went wrong on this page',
    text: 'This is a fault in the site, not something you did. Reloading usually fixes it; if it keeps happening, please tell the site’s administrator which page it was.',
    reload: 'Reload the page',
    home: 'Go to the home page',
    updatedTitle: 'The site has just been updated',
    updatedText: 'A newer version of the site was published while this page was open. Reload to continue.',
  },
  problems: {
    offline: 'There is no connection to the database. Check your internet connection and try again; your changes are still on the page.',
    server: 'The database is not answering right now. Wait a minute and try again; your changes are still on the page.',
    signedOut: 'Your sign-in has expired. Sign in again, then repeat what you were doing.',
    notAdmin: 'This account is not allowed to make changes.',
    tooManyTries: 'Too many attempts in a short time. Wait a minute and try again.',
    duplicate: 'Something with this name already exists.',
    linked: 'This refers to something that no longer exists. Reload the page and try again.',
    gone: 'This record no longer exists. It may have been deleted in another tab.',
    notSaved: 'Nothing was changed: the record may have been deleted, or you were signed out. Reload the page and try again.',
    empty: 'A required field is empty.',
    yearRange: 'A year must be between 600 and 2200.',
    yearDigits: 'A year is written with digits only, for example 1975.',
    number: 'A field that takes a number contains something else.',
    url: 'An online link must start with http:// or https://.',
    fileTooBig: 'This file is larger than 50 MB.',
    fileType: 'Only PDF, JPEG, PNG and WebP files can be uploaded.',
    questionClosed: 'This question has already been closed, perhaps in another tab.',
    answerByEditing: 'This question is answered by editing the record.',
    answerEmpty: 'Write an answer first.',
    samePerson: 'Choose two different people.',
    samePassword: 'The new password must be different from the current one.',
    weakPassword: 'This password is too easy to guess. Use a longer one, mixing words, digits or signs.',
    wrongLogin: 'Wrong email or password.',
    personGone: 'One of these people no longer exists. Reload the page.',
    unknown: 'Something unexpected went wrong. Try again; if it keeps happening, reload the page.',
  } satisfies Record<ProblemKey, string>,
  home: {
    intro: [
      'lists Japanese literature and Japanese studies published in Romanian: translations, studies, textbooks, dictionaries and journal articles.',
      'Each record gives the Romanian edition and, where known, the original Japanese title. Some records include the text itself.',
    ],
    records: (n: number) => `${n} records`,
    byType: 'Publication types',
    bySubject: 'Most frequent subjects',
    browseAll: 'Browse all records',
  },
  about: {
    title: 'About',
    searchTips: 'Searching',
    tips: [
      'Diacritics and macrons are optional: kobo finds Kōbō, strain finds străin.',
      'Small spelling mistakes are forgiven: kawabta finds Kawabata.',
      'Every word you type must appear in the record: author, translator, title, original title, journal, publisher, series or subject.',
      'Works can also be found by the English or Japanese title of the original, where one has been added.',
    ],
    contact: 'Contact',
  },
  notFound: {
    title: 'Page not found',
    text: 'There is no page at this address. The link may be mistyped, or the record may have been removed.',
    work: (id: string) => `There is no record ${id}.`,
    person: 'There is no person at this address.',
    search: 'Search the bibliography',
  },
  languages: {
    English: 'English',
    German: 'German',
    Russian: 'Russian',
    French: 'French',
    Japanese: 'Japanese',
  } as Record<string, string>,
  search: {
    label: 'Search the bibliography',
    placeholder: 'Title, author, translator, journal, subject…',
    button: 'Search',
    results: (from: number, to: number, total: number) => `Results ${from}–${to} of ${total}`,
    sortBy: 'Sort by',
    sort: { relevance: 'Relevance', newest: 'Newest first', oldest: 'Oldest first', title: 'Title A–Z' },
    loading: 'Loading results…',
    empty: (q: string) => `No works match “${q}”.`,
    emptyFiltered: 'No works match these filters.',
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
    showAll: (n: number) => `Show all ${n}`,
    showFewer: 'Show fewer',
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
    otherTitles: 'Also known as',
    about: 'About',
    institution: 'Institution',
    contents: 'Contents',
    online: 'Online',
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
  person: {
    works: (n: number) => (n === 1 ? '1 work' : `${n} works`),
    otherNames: 'Also written',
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
  file: { pdf: 'PDF', image: 'Image' },
  footer: {
    database: 'A bibliography of Japanese literature and studies published in Romanian.',
  },
  admin: { nav: 'Admin', edit: 'Edit', signIn: 'Admin' },
}

type Strings = typeof en

const ro: Strings = {
  nav: { search: 'Căutare', about: 'Despre' },
  langSwitch: 'Limba interfeței',
  skipLink: 'Salt la conținut',
  states: {
    loading: 'Se încarcă…',
    error: 'Pagina nu a putut fi încărcată. Încercați din nou peste câteva momente.',
    offline: 'Se pare că nu sunteți conectat la internet. Pagina se va încărca singură când revine conexiunea.',
    server: 'Baza de date nu răspunde în acest moment. Încercați din nou peste un minut.',
    retry: 'Încercați din nou',
    offlineBanner: 'Nu sunteți conectat la internet. Ce este deja pe ecran funcționează; căutarea are nevoie de conexiune.',
    filesError: 'Legăturile către aceste fișiere nu au putut fi pregătite. Reîncărcați pagina pentru a încerca din nou.',
    fileMissing: 'Acest fișier nu este disponibil momentan.',
    homeCounts: 'Numărul de înregistrări nu a putut fi încărcat. Căutarea funcționează în continuare.',
  },
  crash: {
    title: 'Ceva nu a funcționat pe această pagină',
    text: 'Este o eroare a site-ului, nu ceva ce ați făcut dumneavoastră. De obicei, reîncărcarea paginii o rezolvă; dacă se repetă, spuneți-i administratorului site-ului despre ce pagină este vorba.',
    reload: 'Reîncărcați pagina',
    home: 'Mergeți la pagina principală',
    updatedTitle: 'Site-ul tocmai a fost actualizat',
    updatedText: 'O versiune mai nouă a site-ului a fost publicată cât timp pagina era deschisă. Reîncărcați pentru a continua.',
  },
  problems: {
    offline: 'Nu există conexiune cu baza de date. Verificați conexiunea la internet și încercați din nou; modificările sunt încă pe pagină.',
    server: 'Baza de date nu răspunde în acest moment. Așteptați un minut și încercați din nou; modificările sunt încă pe pagină.',
    signedOut: 'Sesiunea a expirat. Autentificați-vă din nou, apoi repetați ce făceați.',
    notAdmin: 'Acest cont nu are dreptul să facă modificări.',
    tooManyTries: 'Prea multe încercări într-un timp scurt. Așteptați un minut și încercați din nou.',
    duplicate: 'Există deja ceva cu acest nume.',
    linked: 'Se face trimitere la ceva ce nu mai există. Reîncărcați pagina și încercați din nou.',
    gone: 'Această înregistrare nu mai există. Poate a fost ștearsă în altă filă.',
    notSaved: 'Nu s-a modificat nimic: poate înregistrarea a fost ștearsă sau ați fost deconectat. Reîncărcați pagina și încercați din nou.',
    empty: 'Un câmp obligatoriu este gol.',
    yearRange: 'Anul trebuie să fie între 600 și 2200.',
    yearDigits: 'Anul se scrie doar cu cifre, de exemplu 1975.',
    number: 'Un câmp care cere un număr conține altceva.',
    url: 'O legătură online trebuie să înceapă cu http:// sau https://.',
    fileTooBig: 'Fișierul este mai mare de 50 MB.',
    fileType: 'Se pot încărca doar fișiere PDF, JPEG, PNG și WebP.',
    questionClosed: 'Această întrebare a fost deja închisă, poate în altă filă.',
    answerByEditing: 'La această întrebare se răspunde modificând înregistrarea.',
    answerEmpty: 'Scrieți mai întâi un răspuns.',
    samePerson: 'Alegeți două persoane diferite.',
    samePassword: 'Parola nouă trebuie să fie diferită de cea actuală.',
    weakPassword: 'Această parolă este prea ușor de ghicit. Folosiți una mai lungă, cu cuvinte, cifre sau semne.',
    wrongLogin: 'Adresă de email sau parolă greșită.',
    personGone: 'Una dintre aceste persoane nu mai există. Reîncărcați pagina.',
    unknown: 'S-a întâmplat ceva neașteptat. Încercați din nou; dacă se repetă, reîncărcați pagina.',
  },
  home: {
    intro: [
      'cuprinde literatura japoneză și studiile despre Japonia publicate în limba română: traduceri, studii, manuale, dicționare și articole de revistă.',
      'Fiecare înregistrare prezintă ediția românească și, acolo unde se cunoaște, titlul original japonez. Unele înregistrări includ și textul.',
    ],
    records: (n) => `${n} înregistrări`,
    byType: 'Tipuri de publicații',
    bySubject: 'Subiectele cele mai frecvente',
    browseAll: 'Toate înregistrările',
  },
  about: {
    title: 'Despre',
    searchTips: 'Căutarea',
    tips: [
      'Diacriticele și macronul sunt opționale: kobo găsește Kōbō, strain găsește străin.',
      'Micile greșeli de scriere sunt tolerate: kawabta găsește Kawabata.',
      'Fiecare cuvânt căutat trebuie să apară în înregistrare: autor, traducător, titlu, titlu original, revistă, editură, colecție sau subiect.',
      'Lucrările pot fi găsite și după titlul englez sau japonez al originalului, acolo unde a fost adăugat.',
    ],
    contact: 'Contact',
  },
  notFound: {
    title: 'Pagina nu există',
    text: 'Nu există nicio pagină la această adresă. Este posibil ca legătura să fie greșită sau ca înregistrarea să fi fost ștearsă.',
    work: (id) => `Nu există înregistrarea ${id}.`,
    person: 'Nu există nicio persoană la această adresă.',
    search: 'Caută în bibliografie',
  },
  languages: {
    English: 'engleză',
    German: 'germană',
    Russian: 'rusă',
    French: 'franceză',
    Japanese: 'japoneză',
  },
  search: {
    label: 'Caută în bibliografie',
    placeholder: 'Titlu, autor, traducător, revistă, subiect…',
    button: 'Caută',
    results: (from, to, total) => `Rezultatele ${from}–${to} din ${total}`,
    sortBy: 'Ordonează după',
    sort: { relevance: 'Relevanță', newest: 'Cele mai noi', oldest: 'Cele mai vechi', title: 'Titlu A–Z' },
    loading: 'Se încarcă rezultatele…',
    empty: (q) => `Nicio lucrare nu corespunde căutării „${q}”.`,
    emptyFiltered: 'Nicio lucrare nu corespunde acestor filtre.',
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
    showAll: (n) => `Arată toate cele ${n}`,
    showFewer: 'Arată mai puține',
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
    otherTitles: 'Cunoscută și ca',
    about: 'Despre',
    institution: 'Instituția',
    contents: 'Cuprins',
    online: 'Online',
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
  person: {
    works: (n) => (n === 1 ? '1 lucrare' : `${n} lucrări`),
    otherNames: 'Scris și',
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
  file: { pdf: 'PDF', image: 'Imagine' },
  footer: {
    database: 'O bibliografie a literaturii și a studiilor japoneze publicate în limba română.',
  },
  admin: { nav: 'Administrare', edit: 'Modifică', signIn: 'Administrare' },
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
