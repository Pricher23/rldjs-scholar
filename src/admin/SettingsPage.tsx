import { useState, type FormEvent } from 'react'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { getSettings, type Settings } from '../lib/api'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { changePassword, saveSettings } from './adminApi'
import { useAdminStrings } from './strings'
import { buttonClass, Field, inputBase, inputClass, Section, Status } from './ui'

function SettingsForm({ initial }: { initial: Settings }) {
  const s = useAdminStrings()
  const [values, setValues] = useState(initial)
  const [status, setStatus] = useState<{ message?: string; error?: string }>({})
  const set = (key: keyof Settings, lang: 'en' | 'ro', value: string) => setValues((v) => ({ ...v, [key]: { ...v[key], [lang]: value } }))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const email = values.contact_email.en.trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setStatus({ error: s.settings.contactInvalid })
    setStatus({ message: s.common.saving })
    try {
      // The email is the same in both languages.
      await saveSettings({ ...values, contact_email: { en: values.contact_email.en, ro: values.contact_email.en } })
      setStatus({ message: s.common.saved })
    } catch (e) {
      setStatus({ error: s.problem(e) })
    }
  }

  const bilingual = (key: 'about' | 'how_to_get_a_copy', title: string, hint: string, rows: number) => (
    <Section title={title} hint={hint}>
      <div className="grid gap-4 md:grid-cols-2">
        {(['en', 'ro'] as const).map((lang) => (
          <Field key={lang} label={lang === 'en' ? s.settings.english : s.settings.romanian}>
            {(p) => <textarea {...p} lang={lang} rows={rows} value={values[key][lang]} onChange={(e) => set(key, lang, e.target.value)} className={inputClass} />}
          </Field>
        ))}
      </div>
    </Section>
  )

  return (
    <form onSubmit={save} noValidate>
      {bilingual('how_to_get_a_copy', s.settings.howToGet, s.settings.howToGetHint, 4)}
      {bilingual('about', s.settings.about, s.settings.aboutHint, 8)}
      <Section title={s.settings.contact} hint={s.settings.contactHint}>
        <Field label={s.settings.contact}>
          {(p) => <input {...p} type="email" value={values.contact_email.en} onChange={(e) => set('contact_email', 'en', e.target.value)} className={`${inputClass} max-w-sm`} />}
        </Field>
      </Section>
      <div className="flex flex-wrap items-center gap-4 border-t border-ink py-3">
        <button type="submit" className={buttonClass.primary}>
          {s.common.save}
        </button>
        <Status {...status} />
      </div>
    </form>
  )
}

function PasswordForm() {
  const s = useAdminStrings()
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<{ message?: string; error?: string }>({})
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (password.length < 10) return setStatus({ error: s.settings.passwordShort })
    try {
      await changePassword(password)
      setPassword('')
      setStatus({ message: s.settings.passwordChanged })
    } catch (e) {
      setStatus({ error: s.problem(e) })
    }
  }
  return (
    <Section title={s.settings.password}>
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
        <Field label={s.settings.newPassword} hint={s.settings.passwordHint}>
          {(p) => <input {...p} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputBase} w-72 max-w-full`} />}
        </Field>
        <button type="submit" className={`${buttonClass.secondary} mb-5`}>
          {s.settings.changePassword}
        </button>
      </form>
      <Status {...status} />
    </Section>
  )
}

export function SettingsPage() {
  const s = useAdminStrings()
  useDocumentTitle(s.settings.title, SITE_NAME)
  const settings = useAsync(getSettings, [])
  if (settings.status === 'loading') return <PageLoading />
  if (settings.status === 'error') return <ErrorState problem={settings.problem} onRetry={settings.retry} />
  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-title font-semibold">{s.settings.title}</h1>
      <p className="mt-2 mb-6 max-w-measure">{s.settings.intro}</p>
      <SettingsForm initial={settings.data} />
      <PasswordForm />
    </div>
  )
}
