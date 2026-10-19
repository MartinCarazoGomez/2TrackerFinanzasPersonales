import type { CSSProperties } from 'react'
import { ACCENT_PRESETS, useTheme } from '../context/ThemeContext'
import { APP_NAME } from '../lib/appName'
import './Ajustes.css'

export function Ajustes() {
  const { accent, setAccent } = useTheme()

  return (
    <section className="page">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Ajustes</h1>
        <p className="page__lead">
          Personaliza el color de la aplicación. Se guarda en este dispositivo.
        </p>
      </header>

      <div className="settings-block">
        <h2 className="settings-block__title">Color de acento</h2>
        <div className="color-grid" role="list">
          {ACCENT_PRESETS.map((preset) => {
            const selected = accent === preset.value
            return (
              <button
                key={preset.id}
                type="button"
                role="listitem"
                className={`color-swatch${selected ? ' color-swatch--selected' : ''}`}
                style={{ '--swatch': preset.value } as CSSProperties}
                aria-pressed={selected}
                aria-label={preset.label}
                onClick={() => setAccent(preset.value)}
              >
                <span className="color-swatch__dot" />
                <span className="color-swatch__label">{preset.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
