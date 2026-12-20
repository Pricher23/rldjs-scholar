import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AppCrashBoundary, RootRouteError, RouteError } from './components/CrashPage'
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
    errorElement: <RootRouteError />,
    // Shown while an admin page's code loads on a first visit straight to its address.
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        // A page that fails shows the error screen between the normal header and footer.
        errorElement: <RouteError />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/search', element: <SearchPage /> },
          { path: '/work/:publicId', element: <WorkPage /> },
          { path: '/person/:id', element: <PersonPage /> },
          { path: '/about', element: <AboutPage /> },
          {
            path: '/admin/login',
            lazy: async () => ({
              Component: (await import('./admin')).LoginPage,
            }),
          },
          {
            path: '/admin',
            lazy: async () => ({
              Component: (await import('./admin')).AdminLayout,
            }),
            children: [
              {
                index: true,
                lazy: async () => ({
                  Component: (await import('./admin')).AdminHome,
                }),
              },
              {
                path: 'questions',
                lazy: async () => ({
                  Component: (await import('./admin')).QuestionsPage,
                }),
              },
              {
                path: 'work/:publicId',
                lazy: async () => ({
                  Component: (await import('./admin')).WorkEditPage,
                }),
              },
              {
                path: 'person/:id',
                lazy: async () => ({
                  Component: (await import('./admin')).PersonEditPage,
                }),
              },
              {
                path: 'subjects',
                lazy: async () => ({
                  Component: (await import('./admin')).SubjectsPage,
                }),
              },
              {
                path: 'settings',
                lazy: async () => ({
                  Component: (await import('./admin')).SettingsPage,
                }),
              },
            ],
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

/** Only seen if the site was published without its database settings. */
function MissingConfig() {
  return (
    <main className="mx-auto max-w-measure px-4 py-10 font-serif text-body">
      <p className="mb-8 font-sans font-semibold">RLDJS Scholar</p>
      <h1 className="text-title font-semibold">The site is not available at the moment</h1>
      <p className="mt-3">Please try again later.</p>
      <p className="mt-6" lang="ro">
        Site-ul nu este disponibil momentan. Vă rugăm să reveniți mai târziu.
      </p>
      <p className="mt-10 font-sans text-small text-ink-2">
        For the maintainer: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the hosting settings (see .env.example),
        then publish again.
      </p>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppCrashBoundary>
      <I18nProvider>
        {supabaseConfigured ? (
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        ) : (
          <MissingConfig />
        )}
      </I18nProvider>
    </AppCrashBoundary>
  </StrictMode>,
)
