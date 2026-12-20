import { CITATION_STYLES, EXPORT_FORMATS } from './citationStyles'
import type { Person, Role, Work, WorkType } from './types'

const CSL_TYPE: Record<WorkType, string> = {
  book: 'book',
  edited_book: 'book',
  book_chapter: 'chapter',
  journal_article: 'article-journal',
  journal: 'periodical',
  dictionary: 'book',
  textbook: 'book',
  dissertation: 'thesis',
  cd_rom: 'book',
}

const CSL_ROLE: Record<Role, string> = {
  author: 'author',
  translator: 'translator',
  editor: 'editor',
  container_editor: 'editor',
  series_editor: 'collection-editor',
  subject: '',
}

function cslName(p: Person) {
  return { family: p.familyName, given: p.givenName }
}

/** Converts a work into CSL-JSON, the format every citation style and export reads. */
export function toCsl(work: Work): Record<string, unknown> {
  const item: Record<string, unknown> = {
    id: work.publicId,
    type: CSL_TYPE[work.type],
    title: work.title,
    language: 'ro',
  }

  for (const { person, role } of work.people) {
    const key = CSL_ROLE[role]
    if (!key) continue
    const list = (item[key] as unknown[] | undefined) ?? []
    list.push(cslName(person))
    item[key] = list
  }

  if (work.year) item.issued = { 'date-parts': [[work.year]] }
  else if (work.yearNote) item.issued = { literal: work.yearNote }

  // The original title is left out on purpose: the RIS exporter writes it over the main title,
  // and APA prints it in a form no style guide asks for.
  const optional: [string, string | number | undefined][] = [
    ['publisher', work.publisher],
    ['publisher-place', work.place],
    ['collection-title', work.series],
    ['collection-number', work.seriesNumber],
    ['edition', work.edition],
    ['number-of-volumes', work.volumes],
    ['number-of-pages', work.pages],
    ['container-title', work.containerTitle],
    ['issue', work.issue],
    ['page', work.pageRange],
    ['ISBN', work.isbn],
    ['ISSN', work.issn],
    ['URL', work.url],
  ]
  for (const [key, value] of optional) {
    if (value !== undefined && value !== '') item[key] = value
  }

  if (work.type === 'dissertation') item.genre = 'PhD dissertation'
  if (work.type === 'cd_rom') item.medium = 'CD-ROM'

  return item
}

/**
 * Classic BibTeX has no translator field, so citation-js drops it. biblatex, Zotero and JabRef
 * read a `translator` field, and plain BibTeX ignores it, so it is added back.
 */
function addBibtexTranslators(bibtex: string, work: Work): string {
  const translators = work.people.filter((wp) => wp.role === 'translator').map((wp) => wp.person)
  if (translators.length === 0) return bibtex
  const value = translators.map((p) => `${p.familyName}, ${p.givenName}`).join(' and ')
  return bibtex.replace(/\n}\s*$/, `\n\ttranslator = {${value}},\n}\n`)
}

export interface Citations {
  styles: { id: string; label: string; html: string; text: string }[]
  exports: { id: string; label: string; content: string; fileName: string; mimeType: string }[]
}

let enginePromise: Promise<typeof import('@citation-js/core')> | null = null

/** citation-js and the CSL files are large, so they load only when someone opens the Cite dialog. */
function loadEngine() {
  enginePromise ??= (async () => {
    const core = await import('@citation-js/core')
    await Promise.all([
      import('@citation-js/plugin-csl'),
      import('@citation-js/plugin-bibtex'),
      import('@citation-js/plugin-ris'),
    ])
    const styles = core.plugins.config.get('@csl').styles
    await Promise.all(
      CITATION_STYLES.map(async (style) => {
        if (!styles.has(style.id)) styles.add(style.id, await style.load())
      }),
    )
    return core
  })()
  return enginePromise
}

export async function buildCitations(work: Work): Promise<Citations> {
  const { Cite } = await loadEngine()
  const cite = new Cite(toCsl(work))

  const styles = CITATION_STYLES.map((style) => {
    const options = { template: style.id, lang: 'en-US' }
    return {
      id: style.id,
      label: style.label,
      html: cite.format('bibliography', { ...options, format: 'html' }),
      text: cite.format('bibliography', { ...options, format: 'text' }).trim(),
    }
  })

  const exports = EXPORT_FORMATS.map((format) => ({
    id: format.id,
    label: format.label,
    content:
      format.id === 'bibtex'
        ? addBibtexTranslators(cite.format('bibtex', { format: 'text' }), work)
        : cite.format('ris', { format: 'text' }),
    fileName: `${work.publicId}.${format.extension}`,
    mimeType: format.mimeType,
  }))

  return { styles, exports }
}
