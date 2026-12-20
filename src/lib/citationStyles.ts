/**
 * The citation styles offered in the Cite dialog, in tab order.
 *
 * To add a style: download its .csl file from
 * https://github.com/citation-style-language/styles into src/lib/csl/,
 * then add one line below. Styles are CC BY-SA 3.0, from the CSL project.
 */
export interface CitationStyle {
  id: string
  label: string
  load: () => Promise<string>
}

export const CITATION_STYLES: CitationStyle[] = [
  { id: 'apa', label: 'APA 7', load: () => import('./csl/apa.csl?raw').then((m) => m.default) },
  { id: 'mla', label: 'MLA 9', load: () => import('./csl/modern-language-association.csl?raw').then((m) => m.default) },
  { id: 'chicago', label: 'Chicago 18', load: () => import('./csl/chicago-notes-bibliography.csl?raw').then((m) => m.default) },
  { id: 'harvard', label: 'Harvard', load: () => import('./csl/harvard-cite-them-right.csl?raw').then((m) => m.default) },
]

export interface ExportFormat {
  id: 'bibtex' | 'ris'
  label: string
  extension: string
  mimeType: string
}

export const EXPORT_FORMATS: ExportFormat[] = [
  { id: 'bibtex', label: 'BibTeX', extension: 'bib', mimeType: 'application/x-bibtex' },
  { id: 'ris', label: 'RIS', extension: 'ris', mimeType: 'application/x-research-info-systems' },
]
