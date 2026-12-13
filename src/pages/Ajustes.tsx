import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { CurrencyPicker } from '../components/CurrencyPicker'
import { usePreferences } from '../context/PreferencesContext'
import { ACCENT_PRESETS, useTheme } from '../context/ThemeContext'
import {
  getSheetsAppendConfig,
  pingSheetsAppend,
  setSheetsAppendConfig,
  type SheetsPingResult,
} from '../data/sheetsAppend'
import { hardRefresh } from '../lib/appUpdate'
import { APP_NAME } from '../lib/appName'
import './Ajustes.css'

export function Ajustes() {
  const { accent, setAccent } = useTheme()
  const {
    currency,
    setCurrency,
    showCents,
    setShowCents,
    hideAmounts,
    setHideAmounts,
    ratesReady,
    ratesPending,
  } = usePreferences()
  const initial = useMemo(() => getSheetsAppendConfig(), [])
  const [appendUrl, setAppendUrl] = useState(initial.url)
  const [appendToken, setAppendToken] = useState(initial.token)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [pingResult, setPingResult] = useState<SheetsPingResult | null>(null)
  const [testing, setTesting] = useState(false)

  function handleSaveAppend(e: FormEvent) {
    e.preventDefault()
    setSheetsAppendConfig({ url: appendUrl, token: appendToken })
    setSaveMsg('Guardado en este dispositivo.')
    setPingResult(null)
  }

  async function handleTest() {
    setSheetsAppendConfig({ url: appendUrl, token: appendToken })
    setTesting(true)
    setPingResult(null)
    const result = await pingSheetsAppend()
    setTesting(false)
    setPingResult(result)
  }

  return (
    <section className="page">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Ajustes</h1>
      </header>

      <div className="settings-block">
        <h2 className="settings-block__title">Divisa de preferencia</h2>
        <CurrencyPicker value={currency} onChange={setCurrency} />
        {!ratesPending && !ratesReady ? (
          <p className="settings-block__help">
            Esta divisa no tiene cotización ahora. Los euros se quedan sin
            convertir.
          </p>
        ) : null}
      </div>

      <div className="settings-block">
        <h2 className="settings-block__title">Presentación</h2>

        <div className="settings-row">
          <div className="settings-row__copy">
            <h3>Céntimos</h3>
          </div>
          <YesNo label="Mostrar céntimos" value={showCents} onChange={setShowCents} />
        </div>

        <div className="settings-row">
          <div className="settings-row__copy">
            <h3>Ocultar importes</h3>
          </div>
          <YesNo
            label="Ocultar importes"
            value={hideAmounts}
            onChange={setHideAmounts}
          />
        </div>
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
        <h2 className="settings-block__title">Versión de la app</h2>
        <button
          type="button"
          className="settings-btn settings-btn--primary"
          onClick={() => void hardRefresh()}
        >
          Actualizar la app
        </button>
      </div>

      <div className="settings-block">
        <h2 className="settings-block__title">Escritura en Sheets</h2>
        <p className="settings-block__help">
          Para gastos y para compra/venta de activos, despliega{' '}
          <code>scripts/sheets-append.gs</code> como aplicación web (misma cuenta
          con acceso a la hoja de gastos y a la de patrimonio) y pega aquí la URL{' '}
          <code>/exec</code> y el token. Si ya lo tenías, vuelve a pegar el script
          y crea una <strong>nueva versión</strong> de la implementación.
        </p>
        <ol className="settings-steps">
          <li>Abre la hoja → Extensiones → Apps Script.</li>
          <li>Pega el contenido actualizado de <code>sheets-append.gs</code>.</li>
          <li>
            Pon el mismo <code>APPEND_TOKEN</code> aquí abajo.
          </li>
          <li>
            Implementar → Aplicación web → Ejecutar como tú → Acceso: cualquiera
            (o Administrar → Nueva versión si ya existía).
          </li>
          <li>Copia la URL que termina en <code>/exec</code>.</li>
          <li>
            Tras pegar o cambiar el script: siempre{' '}
            <strong>nueva versión</strong> de la implementación, si no el ping
            del token no entra.
          </li>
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
          {pingResult ? (
            <div className="settings-checks" aria-live="polite">
              <p
                className={`settings-check is-${pingResult.url.status === 'ok' ? 'ok' : 'err'}`}
              >
                <strong>{pingResult.url.label}</strong>
                {pingResult.url.detail ? (
                  <span>{pingResult.url.detail}</span>
                ) : null}
              </p>
              <p
                className={`settings-check is-${pingResult.token.status === 'ok' ? 'ok' : 'err'}`}
              >
                <strong>{pingResult.token.label}</strong>
                {pingResult.token.detail ? (
                  <span>{pingResult.token.detail}</span>
                ) : null}
              </p>
              <p
                className={`settings-check is-${pingResult.sheet.status === 'ok' ? 'ok' : 'err'}`}
              >
                <strong>{pingResult.sheet.label}</strong>
                {pingResult.sheet.detail ? (
                  <span>{pingResult.sheet.detail}</span>
                ) : null}
              </p>
              {pingResult.ok ? (
                <p className="settings-msg is-ok">
                  Conexión OK. Ya puede escribir filas en el Excel.
                </p>
              ) : null}
            </div>
          ) : null}
        </form>
      </div>
    </section>
  )
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="settings-choice" role="group" aria-label={label}>
      <button
        type="button"
        className={value ? 'is-selected' : ''}
        aria-pressed={value}
        onClick={() => onChange(true)}
      >
        Sí
      </button>
      <button
        type="button"
        className={!value ? 'is-selected' : ''}
        aria-pressed={!value}
        onClick={() => onChange(false)}
      >
        No
      </button>
    </div>
  )
}
