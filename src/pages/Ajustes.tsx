import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { ACCENT_PRESETS, useTheme } from '../context/ThemeContext'
import {
  getSheetsAppendConfig,
  pingSheetsAppend,
  setSheetsAppendConfig,
} from '../data/sheetsAppend'
import { hardRefresh } from '../lib/appUpdate'
import { APP_NAME } from '../lib/appName'
import './Ajustes.css'

export function Ajustes() {
  const { accent, setAccent } = useTheme()
  const initial = useMemo(() => getSheetsAppendConfig(), [])
  const [appendUrl, setAppendUrl] = useState(initial.url)
  const [appendToken, setAppendToken] = useState(initial.token)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [testMsg, setTestMsg] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)

  function handleSaveAppend(e: FormEvent) {
    e.preventDefault()
    setSheetsAppendConfig({ url: appendUrl, token: appendToken })
    setSaveMsg('Guardado en este dispositivo.')
    setTestMsg(null)
  }

  async function handleTest() {
    setSheetsAppendConfig({ url: appendUrl, token: appendToken })
    setTesting(true)
    setTestMsg(null)
    const result = await pingSheetsAppend()
    setTesting(false)
    setTestMsg(
      result.ok
        ? 'Conexión OK. El script responde.'
        : result.error || 'Falló la prueba.',
    )
  }

  return (
    <section className="page">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Ajustes</h1>
        <p className="page__lead">
          Personaliza el color y la escritura en Google Sheets.
        </p>
      </header>

      <div className="settings-block">
        <h2 className="settings-block__title">Versión de la app</h2>
        <p className="settings-block__help">
          El móvil a veces conserva la página anterior. Este botón pide el
          HTML nuevo al servidor y recarga esa versión.
        </p>
        <button
          type="button"
          className="settings-btn settings-btn--primary"
          onClick={() => void hardRefresh()}
        >
          Actualizar la app
        </button>
      </div>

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

      <div className="settings-block">
        <h2 className="settings-block__title">Escritura en Sheets</h2>
        <p className="settings-block__help">
          Para que el botón + añada una fila a la hoja, despliega el script{' '}
          <code>scripts/sheets-append.gs</code> como aplicación web en tu Sheet
          y pega aquí la URL <code>/exec</code> y el mismo token.
        </p>
        <ol className="settings-steps">
          <li>Abre la hoja → Extensiones → Apps Script.</li>
          <li>Pega el contenido de <code>sheets-append.gs</code>.</li>
          <li>
            Pon el mismo <code>APPEND_TOKEN</code> aquí abajo.
          </li>
          <li>
            Implementar → Aplicación web → Ejecutar como tú → Acceso: cualquiera.
          </li>
          <li>Copia la URL que termina en <code>/exec</code>.</li>
        </ol>

        <form className="settings-form" onSubmit={handleSaveAppend}>
          <label className="settings-field">
            <span>URL web app (/exec)</span>
            <input
              type="url"
              inputMode="url"
              placeholder="https://script.google.com/macros/s/…/exec"
              value={appendUrl}
              onChange={(e) => setAppendUrl(e.target.value)}
              autoComplete="off"
            />
          </label>
          <label className="settings-field">
            <span>Token</span>
            <input
              type="text"
              placeholder="el mismo que APPEND_TOKEN"
              value={appendToken}
              onChange={(e) => setAppendToken(e.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="settings-actions">
            <button type="submit" className="settings-btn settings-btn--primary">
              Guardar
            </button>
            <button
              type="button"
              className="settings-btn"
              onClick={() => void handleTest()}
              disabled={testing || !appendUrl.trim()}
            >
              {testing ? 'Probando…' : 'Probar conexión'}
            </button>
          </div>
          {saveMsg ? <p className="settings-msg is-ok">{saveMsg}</p> : null}
          {testMsg ? (
            <p
              className={`settings-msg ${testMsg.startsWith('Conexión') ? 'is-ok' : 'is-err'}`}
            >
              {testMsg}
            </p>
          ) : null}
        </form>
      </div>
    </section>
  )
}
