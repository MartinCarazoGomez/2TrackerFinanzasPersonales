import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME, APP_STORAGE_PREFIX } from './lib/appName'
import './index.css'
import App from './App.tsx'

document.title = APP_NAME

// Aplica el acento guardado antes del primer paint (ajustes)
try {
  const stored =
    localStorage.getItem(`${APP_STORAGE_PREFIX}-accent`) ??
    localStorage.getItem('finanzas-accent')
  if (stored && /^#[0-9a-fA-F]{6}$/.test(stored)) {
    const root = document.documentElement
    root.style.setProperty('--accent', stored)
    root.style.setProperty(
      '--accent-soft',
      `color-mix(in srgb, ${stored} 14%, transparent)`,
    )
    root.style.setProperty(
      '--bg-accent',
      `color-mix(in srgb, ${stored} 18%, #f3f6f4)`,
    )
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', stored)
  }
} catch {
  /* ignore */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
