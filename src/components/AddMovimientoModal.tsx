import { useEffect, useId, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { SiNoToggle } from './SiNoToggle'
import {
  categoriaFromQue,
  detailsForQue,
  sheetFieldOptionsFromListas,
} from '../data/sheetFieldOptions'
import {
  fetchListasCatalog,
  type ListasCatalog,
} from '../data/sheetsClient'
import { ICONS } from '../data/categorias'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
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

type Intent = 'ingreso' | 'gasto' | 'transferencia' | 'deuda'

type DeudaRama = 'ingreso' | 'gasto' | 'transferencia' | 'deuda'

type DeudaSentido = 'comprada' | 'recibida'

type CashIntent = 'ingreso' | 'gasto' | 'transferencia'

type QuickGasto = 'comida' | 'cafe'

const QUICK_GASTO: Record<
  QuickGasto,
  { amount: string; description: string; que: string; detalle: string }
> = {
  comida: {
    amount: '7,5',
    description: 'Comida BBVA',
    que: 'Alimento',
    detalle: 'Comida',
  },
  cafe: {
    amount: '1,45',
    description: 'café BBVA',
    que: 'Café / Tomar algo',
    detalle: 'café',
  },
}

type Step =
  | 'tipo'
  | 'deudaTipo'
  | 'deudaSentido'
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
  | 'transferDesc'

const STEP_TITLE: Record<Step, string> = {
  tipo: '¿Qué quieres registrar?',
  deudaTipo: '¿Qué deuda quieres registrar?',
  deudaSentido: '¿Comprada o recibida?',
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
  transferDesc: 'Descripción',
}

function transferPrefix(from: string, to: string): string {
  if (from && to) return `Transferencia ${from} → ${to}`
  if (from) return `Transferencia desde ${from}`
  if (to) return `Transferencia hasta ${to}`
  return 'Transferencia'
}

function titleForStep(step: Step, que: string): string {
  if (step === 'detalle' && que.trim()) return `Detalle · ${que}`
  if (step === 'fechas') return 'Fechas y prorrateo'
  return STEP_TITLE[step]
}

function cashIntentOf(
  intent: Intent | null,
  deudaRama: DeudaRama | null,
  deudaSentido: DeudaSentido,
): CashIntent | null {
  if (intent === 'ingreso' || intent === 'gasto' || intent === 'transferencia') {
    return intent
  }
  if (intent !== 'deuda' || !deudaRama) return null
  if (deudaRama === 'ingreso' || deudaRama === 'gasto' || deudaRama === 'transferencia') {
    return deudaRama
  }
  return deudaSentido === 'recibida' ? 'ingreso' : 'gasto'
}

/** Mismos pasos para ingreso y gasto; solo cambia el signo (tipo). */
function stepsFor(
  intent: Intent | null,
  spread: boolean,
  deudaRama: DeudaRama | null,
): Step[] {
  if (intent === 'deuda' && !deudaRama) return ['tipo', 'deudaTipo']
  const cash = cashIntentOf(intent, deudaRama, 'comprada')
  const prefix: Step[] =
    intent === 'deuda'
      ? deudaRama === 'deuda'
        ? ['tipo', 'deudaTipo', 'deudaSentido']
        : ['tipo', 'deudaTipo']
      : ['tipo']
  if (cash === 'transferencia') {
    return [...prefix, 'importe', 'transfer', 'transferDesc']
  }
  const base: Step[] = [
    ...prefix,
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

export function AddMovimientoModal({
  open,
  onClose,
  movimientos,
  onSave,
}: Props) {
  const titleId = useId()
  useBodyScrollLock(open)

  const [listas, setListas] = useState<ListasCatalog | null>(null)
  const options = useMemo(
    () => sheetFieldOptionsFromListas(listas, movimientos),
    [listas, movimientos],
  )
  const plataformaOptions = useMemo(() => {
    if (options.metodosPago.length > 0) return options.metodosPago
    return METODO_PAGO_FALLBACK
  }, [options.metodosPago])
  const currencyChoices = useMemo(() => {
    return options.currencies.length > 0 ? options.currencies : ['EUR']
  }, [options.currencies])

  const [step, setStep] = useState<Step>('tipo')
  const [intent, setIntent] = useState<Intent | null>(null)
  const [deudaRama, setDeudaRama] = useState<DeudaRama | null>(null)
  const [deudaSentido, setDeudaSentido] = useState<DeudaSentido>('comprada')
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
  const [transferExtra, setTransferExtra] = useState('')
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
  const [quick, setQuick] = useState<QuickGasto | null>(null)

  const cashIntent = cashIntentOf(intent, deudaRama, deudaSentido)
  const steps = stepsFor(intent, spreadOverTime, deudaRama)
  const fromDeuda = intent === 'deuda'

  useEffect(() => {
    if (!open) return
    const today = todayISO()
    setStep('tipo')
    setIntent(null)
    setDeudaRama(null)
    setDeudaSentido('comprada')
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
    setTransferExtra('')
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
    setQuick(null)

    let cancelled = false
    void fetchListasCatalog()
      .then((catalog) => {
        if (!cancelled) setListas(catalog)
      })
      .catch(() => {
        if (!cancelled) setListas(null)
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

  function resetDraft() {
    const today = todayISO()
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
    setTransferExtra('')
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
    setQuick(null)
  }

  function pickIntent(next: Intent) {
    resetDraft()
    setIntent(next)
    setDeudaRama(null)
    setDeudaSentido('comprada')
    setStep(next === 'deuda' ? 'deudaTipo' : 'importe')
  }

  function pickDeudaRama(next: DeudaRama) {
    resetDraft()
    setDeudaRama(next)
    setDeudaSentido('comprada')
    if (next === 'deuda') {
      setPersona('Deudas')
      setStep('deudaSentido')
      return
    }
    setPersona('Deudas')
    setStep('importe')
  }

  function pickDeudaSentido(next: DeudaSentido) {
    setDeudaSentido(next)
    setPersona('Deudas')
    setError(null)
    setStep('importe')
  }

  function clearQuick() {
    const today = todayISO()
    setQuick(null)
    setDigits('0')
    setCurrency('EUR')
    setDescription('')
    setMerchant('')
    setPersona('')
    setQue('')
    setDetalle('')
    setPaymentMethod('')
    setPaidToday(true)
    setAccruedToday(true)
    setSpreadOverTime(false)
    setFechaPago(today)
    setFechaDevengo(today)
    setError(null)
  }

  function applyQuick(kind: QuickGasto) {
    if (quick === kind) {
      clearQuick()
      return
    }
    const preset = QUICK_GASTO[kind]
    const today = todayISO()
    setQuick(kind)
    setDigits(preset.amount)
    setCurrency('EUR')
    setDescription(preset.description)
    setMerchant('BBVA')
    setPersona('BBVA')
    setQue(preset.que)
    setDetalle(preset.detalle)
    setPaymentMethod('Revolut')
    setPaidToday(true)
    setAccruedToday(true)
    setSpreadOverTime(false)
    setFechaPago(today)
    setFechaDevengo(today)
    setError(null)
  }

  function continueFromTransferBanks() {
    const from = transferFrom.trim()
    const to = transferTo.trim()
    if (!from && !to) {
      setError('Elige al menos Transferencia De o Transferencia Hasta.')
      return
    }
    setTransferExtra('')
    setError(null)
    setStep('transferDesc')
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
    const listed = listas?.tipoCambios?.[code]
    if (Number.isFinite(listed) && listed && listed > 0) {
      return original * listed
    }
    const fx = await getRates('EUR')
    return convertAmount(original, code, 'EUR', fx.rates, 'EUR')
  }

  async function finishNormal(detailOverride?: string) {
    if (!cashIntent || cashIntent === 'transferencia' || saving) return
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
        tipo: cashIntent,
        cantidad: eur,
        originalAmount: original,
        currency: code,
        categoria: categoriaFromQue(queValue),
        fecha: pago,
        fechaDevengo: devengo,
        description: description.trim() || undefined,
        merchant: merchant.trim() || undefined,
        categoryGroup: persona.trim() || (fromDeuda ? 'Deudas' : 'Yo mismo'),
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
      setStep('transfer')
      return
    }
    const original = amountValue()
    if (!Number.isFinite(original) || original <= 0) {
      setError('Introduce una cantidad válida.')
      setStep('importe')
      return
    }

    const prefix = transferPrefix(from, to)
    const extra = transferExtra.trim()
    const label = extra ? `${prefix} ${extra}` : prefix
    // De+Hasta = traspaso interno (no suma). Solo Hasta = entra. Solo De = sale.
    const tipo: MovimientoTipo =
      from && to ? 'transferencia' : to && !from ? 'ingreso' : 'gasto'

    setSaving(true)
    setError(null)
    try {
      const code = currency.toUpperCase() || 'EUR'
      const eur = await resolveEur(original, code)
      const ok = await onSave({
        tipo,
        cantidad: eur,
        originalAmount: original,
        currency: code,
        categoria: categoriaFromQue('Transferencia'),
        fecha: todayISO(),
        description: label,
        merchant: from || to || undefined,
        categoryGroup: fromDeuda ? 'Deudas' : 'Yo mismo',
        subcategory: 'Transferencia',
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
    setListas((prev) => {
      const base =
        prev ??
        ({
          tiposOperacion: [],
          personas: [],
          metodosPago: [],
          monedas: ['EUR'],
          ques: [],
          detailsByQue: {},
          bancos: [],
          repartir: [],
          reglasDias: [],
          tipoCambios: { EUR: 1 },
        } satisfies ListasCatalog)
      const exists = base.bancos.some(
        (b) => b.trim().toLowerCase() === value.toLowerCase(),
      )
      if (exists) return base
      return { ...base, bancos: [...base.bancos, value] }
    })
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
    cashIntent === 'ingreso' ? 'Ha entrado hoy' : 'Se ha gastado hoy'
  const canAdvanceFechas =
    (paidToday || Boolean(fechaPago)) && (accruedToday || Boolean(fechaDevengo))
  const canSaveProrrateo =
    Boolean(spreadStart && spreadEnd) && spreadEnd >= spreadStart

  return createPortal(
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
            <h2 id={titleId}>{titleForStep(step, que)}</h2>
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

        {fromDeuda &&
        deudaRama === 'deuda' &&
        step !== 'tipo' &&
        step !== 'deudaTipo' &&
        step !== 'deudaSentido' ? (
          <div className="tipo-toggle" role="group" aria-label="Sentido de la deuda">
            <button
              type="button"
              className={`tipo-toggle__btn${deudaSentido === 'comprada' ? ' is-active is-deuda' : ''}`}
              disabled={saving}
              onClick={() => setDeudaSentido('comprada')}
            >
              Comprada
            </button>
            <button
              type="button"
              className={`tipo-toggle__btn${deudaSentido === 'recibida' ? ' is-active is-deuda' : ''}`}
              disabled={saving}
              onClick={() => {
                setDeudaSentido('recibida')
                setQuick(null)
              }}
            >
              Recibida
            </button>
          </div>
        ) : (cashIntent === 'ingreso' || cashIntent === 'gasto') &&
          step !== 'tipo' &&
          step !== 'deudaTipo' &&
          step !== 'deudaSentido' ? (
          <div className="tipo-toggle" role="group" aria-label="Tipo de movimiento">
            <button
              type="button"
              className={`tipo-toggle__btn${cashIntent === 'gasto' ? ' is-active is-gasto' : ''}`}
              disabled={saving}
              onClick={() => {
                if (fromDeuda) setDeudaRama('gasto')
                else setIntent('gasto')
              }}
            >
              Gasto
            </button>
            <button
              type="button"
              className={`tipo-toggle__btn${cashIntent === 'ingreso' ? ' is-active is-ingreso' : ''}`}
              disabled={saving}
              onClick={() => {
                if (fromDeuda) setDeudaRama('ingreso')
                else setIntent('ingreso')
                setQuick(null)
              }}
            >
              Ingreso
            </button>
          </div>
        ) : null}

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
            <button
              type="button"
              className="wizard-tipo__btn is-deuda"
              onClick={() => pickIntent('deuda')}
            >
              Deuda
            </button>
          </div>
        ) : null}

        {step === 'deudaTipo' ? (
          <div className="wizard-tipo">
            <button
              type="button"
              className="wizard-tipo__btn is-ingreso"
              onClick={() => pickDeudaRama('ingreso')}
            >
              Ingreso
            </button>
            <button
              type="button"
              className="wizard-tipo__btn is-gasto"
              onClick={() => pickDeudaRama('gasto')}
            >
              Gasto
            </button>
            <button
              type="button"
              className="wizard-tipo__btn is-transfer"
              onClick={() => pickDeudaRama('transferencia')}
            >
              Transferencia
            </button>
            <button
              type="button"
              className="wizard-tipo__btn is-deuda"
              onClick={() => pickDeudaRama('deuda')}
            >
              Deuda
            </button>
          </div>
        ) : null}

        {step === 'deudaSentido' ? (
          <div className="wizard-tipo">
            <button
              type="button"
              className={`wizard-tipo__btn is-deuda${deudaSentido === 'comprada' ? ' is-selected' : ''}`}
              onClick={() => pickDeudaSentido('comprada')}
            >
              Comprada
            </button>
            <button
              type="button"
              className={`wizard-tipo__btn is-deuda${deudaSentido === 'recibida' ? ' is-selected' : ''}`}
              onClick={() => pickDeudaSentido('recibida')}
            >
              Recibida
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

            {quick && cashIntent === 'gasto' && !fromDeuda ? (
              <p className="wizard-quick__hint">
                {QUICK_GASTO[quick].description} · Revolut · BBVA ·{' '}
                {QUICK_GASTO[quick].que}
              </p>
            ) : null}

            <div className="wizard-amount__actions">
              {cashIntent === 'gasto' && !fromDeuda ? (
                <div className="wizard-quick" role="group" aria-label="Gasto rápido">
                  <button
                    type="button"
                    className={`wizard-quick__btn${quick === 'comida' ? ' is-selected' : ''}`}
                    disabled={saving}
                    aria-pressed={quick === 'comida'}
                    onClick={() => applyQuick('comida')}
                  >
                    {ICONS.alimento()}
                    Comida
                  </button>
                  <button
                    type="button"
                    className={`wizard-quick__btn${quick === 'cafe' ? ' is-selected' : ''}`}
                    disabled={saving}
                    aria-pressed={quick === 'cafe'}
                    onClick={() => applyQuick('cafe')}
                  >
                    {ICONS.cafe()}
                    Café
                  </button>
                </div>
              ) : (
                <span />
              )}
              <button
                type="button"
                className={`wizard-next${quick && cashIntent === 'gasto' && !fromDeuda ? ' is-send' : ''}`}
                disabled={!canAdvanceImporte || saving}
                onClick={() => {
                  if (quick && cashIntent === 'gasto' && !fromDeuda) {
                    void finishNormal()
                    return
                  }
                  goNext()
                }}
                aria-label={quick && cashIntent === 'gasto' && !fromDeuda ? 'Guardar en Sheets' : 'Siguiente'}
              >
                →
              </button>
            </div>
          </div>
        ) : null}

        {step === 'descripcion' ? (
          <div className="wizard-text">
            <label className="wizard-text__field">
              <span className="sr-only">Descripción</span>
              <textarea
                autoFocus
                rows={4}
                maxLength={160}
                placeholder="Descripción del movimiento"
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
              De y Hasta: entre tus cuentas (azul, no suma). Solo Hasta: entra
              como ingreso. Solo De: sale como gasto.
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
              onClick={continueFromTransferBanks}
            >
              Descripción →
            </button>
          </div>
        ) : null}

        {step === 'transferDesc' ? (
          <div className="wizard-transfer-desc">
            <p className="wizard-transfer__hint">
              Qué y Detalle: Transferencia. Puedes ampliar la descripción a la
              derecha.
            </p>
            <div className="wizard-transfer-desc__row">
              <span className="wizard-transfer-desc__prefix" title={transferPrefix(transferFrom.trim(), transferTo.trim())}>
                {transferPrefix(transferFrom.trim(), transferTo.trim())}
              </span>
              <input
                type="text"
                className="wizard-transfer-desc__extra"
                value={transferExtra}
                placeholder="nota opcional…"
                maxLength={80}
                autoFocus
                disabled={saving}
                onChange={(e) => setTransferExtra(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void finishTransfer()
                  }
                }}
              />
            </div>
            <button
              type="button"
              className="wizard-submit"
              disabled={saving || !canSaveTransfer}
              onClick={() => void finishTransfer()}
            >
              {saving ? 'Guardando…' : 'Guardar transferencia'}
            </button>
          </div>
        ) : null}

        {step !== 'tipo' &&
        step !== 'deudaTipo' &&
        step !== 'deudaSentido' &&
        step !== 'importe' &&
        step !== 'descripcion' &&
        step !== 'comercio' &&
        step !== 'fechas' &&
        step !== 'prorrateo' &&
        step !== 'transfer' &&
        step !== 'transferDesc' ? (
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
    </div>,
    document.body,
  )
}
