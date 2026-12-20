import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { buildCitations, type Citations } from '../lib/citations'
import { useI18n } from '../lib/i18n'
import { SafeHtml } from '../lib/safeHtml'
import type { Work } from '../lib/types'

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; citations: Citations }

async function copyCitation(html: string, text: string) {
  // Rich copy keeps the italics when pasting into Word or Google Docs; plain text is the fallback.
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      }),
    ])
    return
  }
  await navigator.clipboard.writeText(text)
}

function download(content: string, fileName: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export function CitationModal({ work, onClose }: { work: Work; onClose: () => void }) {
  const { t } = useI18n()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [active, setActive] = useState(0)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const baseId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    let cancelled = false
    buildCitations(work).then(
      (citations) => !cancelled && setState({ status: 'ready', citations }),
      () => !cancelled && setState({ status: 'error' }),
    )
    return () => {
      cancelled = true
    }
  }, [work])

  const selectTab = (index: number) => {
    setActive(index)
    setCopyStatus('idle')
    tabRefs.current[index]?.focus()
  }

  const onTabKeyDown = (event: KeyboardEvent, count: number) => {
    const moves: Record<string, number> = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: count - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    selectTab((moves[event.key] + count) % count)
  }

  const titleId = `${baseId}-title`

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && dialogRef.current?.close()}
      className="m-auto w-[min(40rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] rounded-sm border border-ink-2 bg-paper p-0 text-ink shadow-modal"
    >
      <div className="flex items-baseline justify-between border-b border-rule px-5 py-3">
        <h2 id={titleId} className="text-heading font-semibold">
          {t.cite.title}
        </h2>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label={t.cite.close}
          className="-mr-2 px-2 text-heading leading-none text-ink-2 hover:text-ink"
        >
          ×
        </button>
      </div>

      <div className="px-5 py-4">
        {state.status === 'loading' && <p className="min-h-32 text-ink-2">{t.cite.loading}</p>}
        {state.status === 'error' && (
          <p role="alert" className="min-h-32">
            {t.cite.error}
          </p>
        )}
        {state.status === 'ready' && (
          <>
            <div role="tablist" aria-label={t.cite.title} className="flex flex-wrap gap-x-1 border-b border-rule">
              {state.citations.styles.map((style, i) => (
                <button
                  key={style.id}
                  ref={(el) => {
                    tabRefs.current[i] = el
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${style.id}`}
                  aria-selected={i === active}
                  aria-controls={`${baseId}-panel`}
                  tabIndex={i === active ? 0 : -1}
                  onClick={() => selectTab(i)}
                  onKeyDown={(event) => onTabKeyDown(event, state.citations.styles.length)}
                  className={`-mb-px border-b-2 px-2 py-1.5 ${
                    i === active ? 'border-ink font-semibold' : 'border-transparent text-ink-2 hover:text-ink'
                  }`}
                >
                  {style.label}
                </button>
              ))}
            </div>

            {(() => {
              const style = state.citations.styles[active]
              return (
                <div
                  role="tabpanel"
                  id={`${baseId}-panel`}
                  aria-labelledby={`${baseId}-tab-${style.id}`}
                  className="pt-4"
                >
                  <div className="min-h-24 pl-6 -indent-6 font-serif text-body select-all">
                    <SafeHtml html={style.html} />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        copyCitation(style.html, style.text).then(
                          () => setCopyStatus('copied'),
                          () => setCopyStatus('failed'),
                        )
                      }
                      className="rounded-sm border border-ink-2 px-3 py-1 font-semibold hover:bg-rule"
                    >
                      {t.cite.copy}
                    </button>
                    <p role="status" className="text-ink-2">
                      {copyStatus === 'copied' && t.cite.copied}
                      {copyStatus === 'failed' && t.cite.copyFailed}
                    </p>
                  </div>
                </div>
              )
            })()}

            <div className="mt-5 border-t border-rule pt-3">
              <p className="text-ink-2">{t.cite.downloads}</p>
              <ul className="mt-1 flex gap-4">
                {state.citations.exports.map((exp) => (
                  <li key={exp.id}>
                    <button
                      type="button"
                      onClick={() => download(exp.content, exp.fileName, exp.mimeType)}
                      className="text-link underline underline-offset-[0.15em] hover:text-ink"
                    >
                      {exp.label}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-small text-ink-2">{t.cite.note}</p>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
