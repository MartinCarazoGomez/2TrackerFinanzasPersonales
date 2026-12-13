import { useEffect, useId, useMemo, useState } from 'react'
import { SiNoToggle } from './SiNoToggle'
import {
  categoriaFromQue,
  detailsForQue,
  sheetFieldOptionsFromMovimientos,
} from '../data/sheetFieldOptions'
import {
  fetchBancosFromListas,
  fetchMetodosPagoFromListas,
} from '../data/sheetsClient'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import { POPULAR_CURRENCIES } from '../lib/currencies'
import { todayISO } from '../lib/format'
import { convertAmount, getRates } from '../lib/fx'
import type {
  Categoria,
  DaysRule,
  Movimiento,
  MovimientoTipo,
} from '../types/movimientos'
import './AddMovimientoModal.css'

export type NuevoMovimientoInput = {
  tipo: MovimientoTipo
  cantidad: number
  categoria: Categoria
  fecha: string
  fechaDevengo?: string
  currency: string
  originalAmount: number
  description?: string
  merchant?: string
  categoryGroup?: string
  subcategory?: string
  detail?: string
  nota?: string
  transferFrom?: string
  transferTo?: string
  paymentMethod?: string
  spreadOverTime?: boolean
  startDate?: string
  endDate?: string
  daysRule?: DaysRule
}

type Props = {
  open: boolean
  onClose: () => void
  movimientos: Movimiento[]
  onSave: (data: NuevoMovimientoInput) => boolean | void | Promise<boolean | void>
}

type Intent = 'ingreso' | 'gasto' | 'transferencia'

type Step =
  | 'tipo'
  | 'importe'
  | 'descripcion'
  | 'comercio'
  | 'persona'
  | 'que'
  | 'detalle'
  | 'plataforma'
  | 'fechas'
  | 'prorrateo'
  | 'transfer'

const STEPS_TRANSFER: Step[] = ['tipo', 'importe', 'transfer']

const STEP_TITLE: Record<Step, string> = {
  tipo: '¿Qué quieres registrar?',
  importe: 'Cantidad',
  descripcion: 'Descripción',
  comercio: 'Comercio - Deudor',
  persona: 'Persona / Situación',
  que: 'Qué',
  detalle: 'Detalle',
  plataforma: 'Método de pago',
  fechas: 'Fechas',
  prorrateo: 'Cómo se reparte',
  transfer: 'Transferencia',
}

function titleForStep(step: Step, que: string, intent: Intent | null): string {
  if (step === 'descripcion' && intent === 'ingreso') {
    return '¿De dónde viene este ingreso?'
  }
  if (step === 'descripcion' && intent === 'gasto') {
    return '¿En qué te has gastado el dinero?'
  }
  if (step === 'plataforma' && intent === 'ingreso') {
    return '¿Método de cobro?'
  }
  if (step === 'plataforma' && intent === 'gasto') {
    return '¿Método de pago?'
  }
  if (step === 'detalle' && que.trim()) return `Detalle · ${que}`
  if (step === 'fechas') return 'Fechas y prorrateo'
  return STEP_TITLE[step]
}

function stepsFor(intent: Intent | null, spread: boolean): Step[] {
  if (intent === 'transferencia') return STEPS_TRANSFER
  // Método de pago justo después del importe (obligatorio y visible).
  if (intent === 'ingreso') {
    const ingresoSteps: Step[] = [
      'tipo',
      'importe',
      'plataforma',
      'descripcion',
      'fechas',
    ]
    if (spread) ingresoSteps.push('prorrateo')
    return ingresoSteps
  }
  const base: Step[] = [
    'tipo',
    'importe',
    'plataforma',
    'descripcion',
    'comercio',
    'persona',
    'que',
    'detalle',
    'fechas',
  ]
  if (spread) base.push('prorrateo')
  return base
}

const METODO_PAGO_FALLBACK = [
  'Revolut',
  'BBVA',
  'Trade Republic',
  'Cash',
  'Bizum',
  'Transferencia',
]

const INGRESO_FALLBACK = ['Salario', 'Regalos/Donaciones', 'Otros']

export function AddMovimientoModal({
  open,
  onClose,
  movimientos,
  onSave,
}: Props) {
  const titleId = useId()
  useBodyScrollLock(open)

  const [listasBancos, setListasBancos] = useState<string[]>([])
  const [metodosPago, setMetodosPago] = useState<string[]>(METODO_PAGO_FALLBACK)
  const options = useMemo(
    () => sheetFieldOptionsFromMovimientos(movimientos, listasBancos),
    [movimientos, listasBancos],
  )
  const plataformaOptions = useMemo(() => {
    const merged = [...metodosPago]
    for (const label of METODO_PAGO_FALLBACK) {
      if (
        !merged.some((item) => item.trim().toLowerCase() === label.toLowerCase())
      ) {
        merged.push(label)
      }
    }
    return merged
  }, [metodosPago])
  const currencyChoices = useMemo(() => {
    const set = new Set<string>([
      'EUR',
      ...POPULAR_CURRENCIES,
      ...options.currencies,
    ])
    return [...set]
  }, [options.currencies])

  const [step, setStep] = useState<Step>('tipo')
  const [intent, setIntent] = useState<Intent | null>(null)
  const [digits, setDigits] = useState('0')
  const [currency, setCurrency] = useState('EUR')
  const [description, setDescription] = useState('')
  const [merchant, setMerchant] = useState('')
  const [persona, setPersona] = useState('')
  const [que, setQue] = useState('')
  const [detalle, setDetalle] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [transferFrom, setTransferFrom] = useState('')
  const [transferTo, setTransferTo] = useState('')
  const [paidToday, setPaidToday] = useState(true)
  const [accruedToday, setAccruedToday] = useState(true)
  const [spreadOverTime, setSpreadOverTime] = useState(false)
  const [fechaPago, setFechaPago] = useState(todayISO)
  const [fechaDevengo, setFechaDevengo] = useState(todayISO)
  const [spreadStart, setSpreadStart] = useState(todayISO)
  const [spreadEnd, setSpreadEnd] = useState(todayISO)
  const [daysRule, setDaysRule] = useState<DaysRule>('all_days')
  const [custom, setCustom] = useState('')
  const [customBank, setCustomBank] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const steps = stepsFor(intent, spreadOverTime)

  useEffect(() => {
    if (!open) return
    const today = todayISO()
    setStep('tipo')
    setIntent(null)
    setDigits('0')
    setCurrency('EUR')
    setDescription('')
    setMerchant('')
    setPersona('')
    setQue('')
    setDetalle('')
    setPaymentMethod('')
    setTransferFrom('')
    setTransferTo('')
    setPaidToday(true)
    setAccruedToday(true)
    setSpreadOverTime(false)
    setFechaPago(today)
    setFechaDevengo(today)
    setSpreadStart(today)
    setSpreadEnd(today)
    setDaysRule('all_days')
    setCustom('')
    setCustomBank('')
    setSaving(false)
    setError(null)

    let cancelled = false
    void Promise.all([fetchBancosFromListas(), fetchMetodosPagoFromListas()])
      .then(([bancos, metodos]) => {
        if (cancelled) return
        setListasBancos(bancos)
        if (metodos.length > 0) setMetodosPago(metodos)
      })
      .catch(() => {
        if (cancelled) return
        setListasBancos([])
      })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, saving])

  const detailOptions = useMemo(
    () => detailsForQue(options, que),
    [options, que],
  )

  const ingresoOptions = useMemo(() => {
    const fromSheet = detailsForQue(options, 'Ingresos')
    const merged = [...fromSheet]
    for (const label of INGRESO_FALLBACK) {
      if (
        !merged.some((item) => item.trim().toLowerCase() === label.toLowerCase())
      ) {
        merged.push(label)
      }
    }
    // También Qué de ingresos reales vistos en la hoja (p. ej. Venta Acciones).
    for (const m of movimientos) {
      if (m.tipo !== 'ingreso') continue
      const q = m.subcategory?.trim()
      if (!q || q.toLowerCase() === 'ingresos') continue
      if (!merged.some((item) => item.trim().toLowerCase() === q.toLowerCase())) {
        merged.push(q)
      }
    }
    return merged
  }, [options, movimientos])

  if (!open) return null

  const stepIndex = Math.max(0, steps.indexOf(step))

  function goNext() {
    const i = steps.indexOf(step)
    if (i < steps.length - 1) {
      setCustom('')
      setError(null)
      setStep(steps[i + 1])
    }
  }

  function goBack() {
    const i = steps.indexOf(step)
    if (i <= 0) {
      onClose()
      return
    }
    setCustom('')
    setError(null)
    setStep(steps[i - 1])
  }

  function pickIntent(next: Intent) {
    const today = todayISO()
    setIntent(next)
    setDigits('0')
    setCurrency('EUR')
    setDescription('')
    setMerchant('')
    setPersona('')
    setQue('')
    setDetalle('')
    setPaymentMethod('')
    setTransferFrom('')
    setTransferTo('')
    setPaidToday(true)
    setAccruedToday(true)
    setSpreadOverTime(false)
    setFechaPago(today)
    setFechaDevengo(today)
    setSpreadStart(today)
    setSpreadEnd(today)
    setDaysRule('all_days')
    setCustom('')
    setCustomBank('')
    setError(null)
    setStep('importe')
  }

  function pickIngresoOption(value: string) {
    const trimmed = value.trim()
    if (!trimmed) return
    setDescription(trimmed)
    // Origen de ingreso → Qué Ingresos + Detalle (salvo si eligió otro Qué de ingreso).
    const isKnownQue = options.ques.some(
      (item) => item.trim().toLowerCase() === trimmed.toLowerCase(),
    )
    if (isKnownQue && trimmed.toLowerCase() !== 'ingresos') {
      setQue(trimmed)
      setDetalle('')
    } else {
      setQue('Ingresos')
      setDetalle(trimmed)
    }
    goNext()
  }

  function pushKey(key: string) {
    setDigits((prev) => {
      if (key === 'back') {
        if (prev.length <= 1) return '0'
        return prev.slice(0, -1)
      }
      if (key === ',') {
        if (prev.includes(',')) return prev
        return `${prev},`
      }
      if (prev === '0') return key
      const [, dec = ''] = prev.split(',')
      if (prev.includes(',') && dec.length >= 2) return prev
      if (!prev.includes(',') && prev.replace(/\D/g, '').length >= 9) return prev
      return `${prev}${key}`
    })
  }

  function amountValue(): number {
    const n = Number(digits.replace(/\./g, '').replace(',', '.'))
    return Number.isFinite(n) ? n : NaN
  }

  function pickOption(value: string) {
    if (step === 'persona') {
      setPersona(value)
      goNext()
      return
    }
    if (step === 'que') {
      setQue(value)
      setDetalle('')
      goNext()
      return
    }
    if (step === 'detalle') {
      setDetalle(value)
      goNext()
      return
    }
    if (step === 'plataforma') {
      setPaymentMethod(value)
      goNext()
    }
  }

  function resolvedFechaPago(): string {
    return paidToday ? todayISO() : fechaPago
  }

  function resolvedFechaDevengo(): string {
    return accruedToday ? todayISO() : fechaDevengo
  }

  function continueFromFechas() {
    if (!paidToday && !fechaPago) {
      setError('Elige la fecha de pago.')
      return
    }
    if (!accruedToday && !fechaDevengo) {
      setError('Elige la fecha de devengo.')
      return
    }
    setError(null)
    if (spreadOverTime) {
      setSpreadStart((prev) => prev || resolvedFechaPago())
      setSpreadEnd((prev) => prev || resolvedFechaPago())
      goNext()
      return
    }
    void finishNormal()
  }

  function continueFromProrrateo() {
    if (!spreadStart || !spreadEnd) {
      setError('Elige fecha de inicio y fin del prorrateo.')
      return
    }
    if (spreadEnd < spreadStart) {
      setError('La fecha fin no puede ser anterior al inicio.')
      return
    }
    setError(null)
    void finishNormal()
  }

  function confirmCustom() {
    const value = custom.trim()
    if (!value) return
    pickOption(value)
  }

  function confirmDescription() {
    if (!description.trim()) return
    goNext()
  }

  function confirmComercio() {
    if (!merchant.trim()) return
    goNext()
  }

  async function resolveEur(original: number, code: string): Promise<number> {
    if (code === 'EUR') return original
    const fx = await getRates('EUR')
    return convertAmount(original, code, 'EUR', fx.rates, 'EUR')
  }

  async function finishNormal(detailOverride?: string) {
    if (!intent || intent === 'transferencia' || saving) return
    const original = amountValue()
    if (!Number.isFinite(original) || original <= 0) {
      setError('Introduce una cantidad válida.')
      setStep('importe')
      return
    }
    const platform = paymentMethod.trim()
    if (!platform) {
      setError('Elige el método de pago (Revolut, BBVA, Bizum…).')
      setStep('plataforma')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const code = currency.toUpperCase() || 'EUR'
      const eur = await resolveEur(original, code)
      const queValue = que.trim() || 'Otro'
      const detailValue = (detailOverride ?? detalle).trim()
      const pago = resolvedFechaPago()
      const devengo = resolvedFechaDevengo()
      const ok = await onSave({
        tipo: intent,
        cantidad: eur,
        originalAmount: original,
        currency: code,
        categoria: categoriaFromQue(queValue),
        fecha: pago,
        fechaDevengo: devengo,
        description: description.trim() || undefined,
        merchant: merchant.trim() || undefined,
        categoryGroup: persona.trim() || 'Yo mismo',
        subcategory: queValue,
        detail: detailValue || undefined,
        nota: detailValue || description.trim() || undefined,
        paymentMethod: platform,
        spreadOverTime,
        startDate: spreadOverTime ? spreadStart : undefined,
        endDate: spreadOverTime ? spreadEnd : undefined,
        daysRule: spreadOverTime ? daysRule : undefined,
      })
      if (ok === false) {
        setError('No se pudo guardar el movimiento en Sheets.')
        return
      }
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el movimiento',
      )
    } finally {
      setSaving(false)
    }
  }

  async function finishTransfer() {
    if (saving) return
    const from = transferFrom.trim()
    const to = transferTo.trim()
    if (!from && !to) {
      setError('Elige al menos Transferencia De o Transferencia Hasta.')
      return
    }
    const original = amountValue()
    if (!Number.isFinite(original) || original <= 0) {
      setError('Introduce una cantidad válida.')
      setStep('importe')
      return
    }

    // Solo De → gasto (−). Solo Hasta → ingreso (+). Ambos → gasto (sale de De).
    const tipo: MovimientoTipo = !from && to ? 'ingreso' : 'gasto'

    setSaving(true)
    setError(null)
    try {
      const code = currency.toUpperCase() || 'EUR'
      const eur = await resolveEur(original, code)
      const label =
        from && to
          ? `Transferencia ${from} → ${to}`
          : from
            ? `Transferencia desde ${from}`
            : `Transferencia hasta ${to}`
      const ok = await onSave({
        tipo,
        cantidad: eur,
        originalAmount: original,
        currency: code,
        categoria: 'otro',
        fecha: todayISO(),
        description: label,
        merchant: from || to || undefined,
        categoryGroup: 'Yo mismo',
        subcategory: 'Otro',
        detail: 'Transferencia',
        nota: label,
        transferFrom: from || undefined,
        transferTo: to || undefined,
        paymentMethod: from || to || undefined,
      })
      if (ok === false) {
        setError('No se pudo guardar el movimiento en Sheets.')
        return
      }
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el movimiento',
      )
    } finally {
      setSaving(false)
    }
  }

  function addCustomBank() {
    const value = customBank.trim()
    if (!value) return
    setListasBancos((prev) =>
      prev.some((b) => b.trim().toLowerCase() === value.toLowerCase())
        ? prev
        : [...prev, value],
    )
    if (!transferFrom) setTransferFrom(value)
    else if (!transferTo) setTransferTo(value)
    setCustomBank('')
  }

  const listForStep =
    step === 'persona'
      ? options.personas
      : step === 'que'
        ? options.ques
        : step === 'detalle'
          ? detailOptions
          : step === 'plataforma'
            ? plataformaOptions
            : []

  const canAdvanceImporte = Number.isFinite(amountValue()) && amountValue() > 0
  const canAdvanceDescription = description.trim().length > 0
  const canAdvanceComercio = merchant.trim().length > 0
  const canSaveTransfer = Boolean(transferFrom.trim() || transferTo.trim())
  const paidLabel =
    intent === 'ingreso' ? 'Ha entrado hoy' : 'Se ha gastado hoy'
  const canAdvanceFechas =
    (paidToday || Boolean(fechaPago)) && (accruedToday || Boolean(fechaDevengo))
  const canSaveProrrateo =
    Boolean(spreadStart && spreadEnd) && spreadEnd >= spreadStart

  return (
    <div className="modal-root" role="presentation">
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Cerrar"
        onClick={() => {
          if (!saving) onClose()
        }}
      />
      <div
        className="modal-panel wizard-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="modal-panel__header">
          <div className="wizard-heading">
            <button
              type="button"
              className="wizard-back"
              onClick={goBack}
              disabled={saving}
            >
              ←
            </button>
            <h2 id={titleId}>{titleForStep(step, que, intent)}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={saving}
          >
            ×
          </button>
        </header>

        <div className="wizard-dots" aria-hidden="true">
          {steps.map((s, i) => (
            <span
              key={s}
              className={`wizard-dot${i === stepIndex ? ' is-active' : ''}${i < stepIndex ? ' is-done' : ''}`}
            />
          ))}
        </div>

        {step === 'tipo' ? (
          <div className="wizard-tipo">
            <button
              type="button"
              className="wizard-tipo__btn is-ingreso"
              onClick={() => pickIntent('ingreso')}
            >
              Ingreso
            </button>
            <button
              type="button"
              className="wizard-tipo__btn is-gasto"
              onClick={() => pickIntent('gasto')}
            >
              Gasto
            </button>
            <button
              type="button"
              className="wizard-tipo__btn is-transfer"
              onClick={() => pickIntent('transferencia')}
            >
              Transferencia
            </button>
          </div>
        ) : null}

        {step === 'importe' ? (
          <div className="wizard-amount">
            <div className="wizard-amount__row">
              <p className="wizard-amount__value" aria-live="polite">
                {digits}
              </p>
              <label className="wizard-amount__fx">
                <span className="sr-only">Divisa</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {currencyChoices.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="numpad" role="group" aria-label="Teclado numérico">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'].map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    className={`numpad__key${key === 'back' ? ' is-back' : ''}`}
                    onClick={() => pushKey(key)}
                  >
                    {key === 'back' ? '⌫' : key}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              className="wizard-next"
              disabled={!canAdvanceImporte}
              onClick={goNext}
              aria-label="Siguiente"
            >
              →
            </button>
          </div>
        ) : null}

        {step === 'descripcion' && intent === 'ingreso' ? (
          <div className="wizard-pick">
            <div className="wizard-options" role="listbox">
              {ingresoOptions.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="option"
                  className="wizard-option"
                  disabled={saving}
                  onClick={() => pickIngresoOption(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="wizard-custom">
              <input
                type="text"
                value={custom}
                placeholder="Otro origen…"
                maxLength={80}
                disabled={saving}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (custom.trim()) pickIngresoOption(custom)
                  }
                }}
              />
              <button
                type="button"
                className="wizard-next"
                disabled={!custom.trim() || saving}
                onClick={() => pickIngresoOption(custom)}
                aria-label="Siguiente"
              >
                →
              </button>
            </div>
          </div>
        ) : null}

        {step === 'descripcion' && intent === 'gasto' ? (
          <div className="wizard-text">
            <label className="wizard-text__field">
              <span className="sr-only">Descripción</span>
              <textarea
                autoFocus
                rows={4}
                maxLength={160}
                placeholder="¿En qué te has gastado el dinero?"
                value={description}
                disabled={saving}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    confirmDescription()
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="wizard-next"
              disabled={!canAdvanceDescription || saving}
              onClick={confirmDescription}
              aria-label="Siguiente"
            >
              →
            </button>
          </div>
        ) : null}

        {step === 'comercio' ? (
          <div className="wizard-text">
            <label className="wizard-text__field">
              <span className="sr-only">Comercio - Deudor</span>
              <textarea
                autoFocus
                rows={3}
                maxLength={120}
                placeholder="Comercio o persona (deudor)"
                value={merchant}
                disabled={saving}
                onChange={(e) => setMerchant(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    confirmComercio()
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="wizard-next"
              disabled={!canAdvanceComercio || saving}
              onClick={confirmComercio}
              aria-label="Siguiente"
            >
              →
            </button>
          </div>
        ) : null}

        {step === 'fechas' ? (
          <div className="wizard-dates">
            <div className="wizard-dates__row">
              <div className="wizard-dates__copy">
                <strong>{paidLabel}</strong>
                <span>Columna Fecha Pago</span>
              </div>
              <SiNoToggle
                value={paidToday}
                onChange={(value) => {
                  setPaidToday(value)
                  if (value) setFechaPago(todayISO())
                }}
                ariaLabel={paidLabel}
              />
            </div>
            {!paidToday ? (
              <label className="wizard-dates__field">
                <span>Fecha de pago</span>
                <input
                  type="date"
                  value={fechaPago}
                  disabled={saving}
                  onChange={(e) => setFechaPago(e.target.value)}
                />
              </label>
            ) : null}

            <div className="wizard-dates__row">
              <div className="wizard-dates__copy">
                <strong>Se devenga hoy</strong>
                <span>Columna Fecha Devengo</span>
              </div>
              <SiNoToggle
                value={accruedToday}
                onChange={(value) => {
                  setAccruedToday(value)
                  if (value) setFechaDevengo(todayISO())
                }}
                ariaLabel="Se devenga hoy"
              />
            </div>
            {!accruedToday ? (
              <label className="wizard-dates__field">
                <span>Fecha de devengo</span>
                <input
                  type="date"
                  value={fechaDevengo}
                  disabled={saving}
                  onChange={(e) => setFechaDevengo(e.target.value)}
                />
              </label>
            ) : null}

            <div className="wizard-dates__row">
              <div className="wizard-dates__copy">
                <strong>Se prorratea</strong>
                <span>Por defecto: no se prorratea</span>
              </div>
              <SiNoToggle
                value={spreadOverTime}
                onChange={setSpreadOverTime}
                ariaLabel="Se prorratea"
              />
            </div>

            <button
              type="button"
              className="wizard-submit"
              disabled={!canAdvanceFechas || saving}
              onClick={continueFromFechas}
            >
              {spreadOverTime
                ? 'Cómo se reparte →'
                : saving
                  ? 'Guardando…'
                  : 'Guardar'}
            </button>
          </div>
        ) : null}

        {step === 'prorrateo' ? (
          <div className="wizard-dates">
            <p className="wizard-transfer__hint">
              Igual que en Excel: ¿Repartir en el tiempo?, Fecha Inicio, Fecha
              Fin y Regla de Días.
            </p>
            <label className="wizard-dates__field">
              <span>Fecha inicio</span>
              <input
                type="date"
                value={spreadStart}
                disabled={saving}
                onChange={(e) => setSpreadStart(e.target.value)}
              />
            </label>
            <label className="wizard-dates__field">
              <span>Fecha fin</span>
              <input
                type="date"
                value={spreadEnd}
                disabled={saving}
                onChange={(e) => setSpreadEnd(e.target.value)}
              />
            </label>
            <div className="wizard-dates__rules" role="group" aria-label="Regla de días">
              <button
                type="button"
                className={`wizard-chip${daysRule === 'all_days' ? ' is-selected' : ''}`}
                disabled={saving}
                onClick={() => setDaysRule('all_days')}
              >
                Todos los días
              </button>
              <button
                type="button"
                className={`wizard-chip${daysRule === 'weekdays_only' ? ' is-selected' : ''}`}
                disabled={saving}
                onClick={() => setDaysRule('weekdays_only')}
              >
                Solo laborables
              </button>
            </div>
            <button
              type="button"
              className="wizard-submit"
              disabled={!canSaveProrrateo || saving}
              onClick={continueFromProrrateo}
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        ) : null}

        {step === 'transfer' ? (
          <div className="wizard-transfer">
            <p className="wizard-transfer__hint">
              Elige uno o los dos. Solo De = gasto (−). Solo Hasta = ingreso (+).
            </p>

            <div className="wizard-transfer__block">
              <h3>Transferencia De</h3>
              <div className="wizard-transfer__chips">
                {options.bancos.map((bank) => {
                  const selected = transferFrom === bank
                  return (
                    <button
                      key={`from-${bank}`}
                      type="button"
                      className={`wizard-chip${selected ? ' is-selected' : ''}`}
                      disabled={saving}
                      onClick={() =>
                        setTransferFrom((current) =>
                          current === bank ? '' : bank,
                        )
                      }
                    >
                      {bank}
                    </button>
                  )
                })}
              </div>
              {transferFrom ? (
                <p className="wizard-transfer__picked">De: {transferFrom}</p>
              ) : null}
            </div>

            <div className="wizard-transfer__block">
              <h3>Transferencia Hasta</h3>
              <div className="wizard-transfer__chips">
                {options.bancos.map((bank) => {
                  const selected = transferTo === bank
                  return (
                    <button
                      key={`to-${bank}`}
                      type="button"
                      className={`wizard-chip${selected ? ' is-selected' : ''}`}
                      disabled={saving}
                      onClick={() =>
                        setTransferTo((current) =>
                          current === bank ? '' : bank,
                        )
                      }
                    >
                      {bank}
                    </button>
                  )
                })}
              </div>
              {transferTo ? (
                <p className="wizard-transfer__picked">Hasta: {transferTo}</p>
              ) : null}
            </div>

            <div className="wizard-custom">
              <input
                type="text"
                value={customBank}
                placeholder="Otro banco…"
                maxLength={40}
                disabled={saving}
                onChange={(e) => setCustomBank(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addCustomBank()
                  }
                }}
              />
              <button
                type="button"
                className="wizard-next"
                disabled={!customBank.trim() || saving}
                onClick={addCustomBank}
                aria-label="Añadir banco"
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="wizard-submit"
              disabled={!canSaveTransfer || saving}
              onClick={() => void finishTransfer()}
            >
              {saving ? 'Guardando…' : 'Guardar transferencia'}
            </button>
          </div>
        ) : null}

        {step !== 'tipo' &&
        step !== 'importe' &&
        step !== 'descripcion' &&
        step !== 'comercio' &&
        step !== 'fechas' &&
        step !== 'prorrateo' &&
        step !== 'transfer' ? (
          <div className="wizard-pick">
            {step === 'plataforma' ? (
              <p className="wizard-transfer__hint">
                Columna «Método de Pago» de la hoja. Elige cuenta o medio
                (Revolut, BBVA, Bizum…).
              </p>
            ) : null}
            <div className="wizard-options" role="listbox">
              {listForStep.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="option"
                  className="wizard-option"
                  disabled={saving}
                  onClick={() => pickOption(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="wizard-custom">
              <input
                type="text"
                value={custom}
                placeholder={
                  step === 'plataforma'
                    ? 'Otro método de pago…'
                    : 'Escribir otro…'
                }
                maxLength={80}
                disabled={saving}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    confirmCustom()
                  }
                }}
              />
              <button
                type="button"
                className="wizard-next"
                disabled={!custom.trim() || saving}
                onClick={confirmCustom}
                aria-label="Siguiente"
              >
                →
              </button>
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="modal-form__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}
