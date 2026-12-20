import { Link } from 'react-router'
import { SITE_NAME } from '../config'
import { useI18n } from '../lib/i18n'
import { useDocumentTitle } from '../lib/useAsync'

export function NotFound({ message }: { message?: string }) {
  const { t } = useI18n()
  useDocumentTitle(t.notFound.title, SITE_NAME)
  return (
    <div className="max-w-measure">
      <h1 className="font-serif text-title font-semibold">{t.notFound.title}</h1>
      <p className="mt-3 font-serif text-body">{message ?? t.notFound.text}</p>
      <p className="mt-4">
        <Link to="/search">{t.notFound.search}</Link>
      </p>
    </div>
  )
}
