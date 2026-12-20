import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { I18nProvider } from './lib/i18n'
import { Specimen } from './specimen/Specimen'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <Specimen />
    </I18nProvider>
  </StrictMode>,
)
