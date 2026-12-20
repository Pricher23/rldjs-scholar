import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Layout } from './components/Layout'
import { PageLoading } from './components/States'
import './index.css'
import { AuthProvider } from './lib/auth'
import { I18nProvider } from './lib/i18n'
import { supabaseConfigured } from './lib/supabase'
import { AboutPage } from './pages/AboutPage'
import { HomePage } from './pages/HomePage'
import { NotFound } from './pages/NotFoundPage'
import { PersonPage } from './pages/PersonPage'
import { SearchPage } from './pages/SearchPage'
import { WorkPage } from './pages/WorkPage'

const router = createBrowserRouter([
  {
    element: <Layout />,
    // Shown while an admin page's code loads on a first visit straight to its address.
    hydrateFallbackElement: <PageLoading />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/search', element: <SearchPage /> },
      { path: '/work/:publicId', element: <WorkPage /> },
      { path: '/person/:id', element: <PersonPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/admin/login', lazy: async () => ({ Component: (await import('./admin')).LoginPage }) },
      {
        path: '/admin',
        lazy: async () => ({ Component: (await import('./admin')).AdminLayout }),
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./admin')).AdminHome }) },
          { path: 'questions', lazy: async () => ({ Component: (await import('./admin')).QuestionsPage }) },
          { path: 'work/:publicId', lazy: async () => ({ Component: (await import('./admin')).WorkEditPage }) },
          { path: 'person/:id', lazy: async () => ({ Component: (await import('./admin')).PersonEditPage }) },
          { path: 'subjects', lazy: async () => ({ Component: (await import('./admin')).SubjectsPage }) },
          { path: 'settings', lazy: async () => ({ Component: (await import('./admin')).SettingsPage }) },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])

function MissingConfig() {
  return (
    <main className="mx-auto max-w-measure p-8 font-serif text-body">
      <h1 className="text-title font-semibold">Not connected to the database</h1>
      <p className="mt-3">
        Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (in <code>.env.local</code>, or in the
        hosting settings), then reload. See <code>.env.example</code>.
      </p>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      {supabaseConfigured ? (
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      ) : (
        <MissingConfig />
      )}
    </I18nProvider>
  </StrictMode>,
)
