import { DATABASE_NAME, SITE_NAME } from '../config'
import { getSettings } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { useAsync, useDocumentTitle } from '../lib/useAsync'

/** Splits the teacher's text into paragraphs at blank lines. */
function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
    </>
  )
}

export function AboutPage() {
  const { t, lang } = useI18n()
  useDocumentTitle(t.about.title, SITE_NAME)
  const settings = useAsync(getSettings, [])
  const about = settings.status === 'ready' ? settings.data.about[lang] || settings.data.about.en : ''
  const email = settings.status === 'ready' ? settings.data.contact_email.en.trim() : ''

  return (
    <article className="max-w-measure">
      <h1 className="font-serif text-title font-semibold">{t.about.title}</h1>
      <div className="mt-4 space-y-3 font-serif text-body">
        {about ? (
          <Paragraphs text={about} />
        ) : (
          <>
            <p>
              <i lang="en">{DATABASE_NAME}</i> {t.home.intro[0]}
            </p>
            <p>{t.home.intro[1]}</p>
          </>
        )}
      </div>

      <h2 className="mt-8 mb-2 text-heading font-semibold">{t.about.searchTips}</h2>
      <ul className="list-disc space-y-1 pl-5 font-serif text-body">
        {t.about.tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>

      {email && (
        <>
          <h2 className="mt-8 mb-2 text-heading font-semibold">{t.about.contact}</h2>
          <p className="font-serif text-body">
            <a href={`mailto:${email}`}>{email}</a>
          </p>
        </>
      )}
    </article>
  )
}
