import { useEffect, useId, useState, type FormEvent } from 'react'
import { categoriasPara } from '../data/categorias'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import { todayISO } from '../lib/format'
import type {
  Categoria,
  MovimientoTipo,
} from '../types/movimientos'
import './AddMovimientoModal.css'

type Props = {
  open: boolean
  onClose: () => void
  onSave: (data: {
    tipo: MovimientoTipo
    cantidad: number
    categoria: Categoria
    fecha: string
    nota?: string
  }) => void
}

export function AddMovimientoModal({ open, onClose, onSave }: Props) {
  const titleId = useId()
  useBodyScrollLock(open)
  const [tipo, setTipo] = useState<MovimientoTipo>('gasto')
  const [cantidad, setCantidad] = useState('')
  const [categoria, setCategoria] = useState<Categoria>('alimento')
  const [fecha, setFecha] = useState(todayISO)
  const [nota, setNota] = useState('')

  const categorias = categoriasPara(tipo)

  useEffect(() => {
    if (!open) return
    setTipo('gasto')
    setCantidad('')
    setCategoria('alimento')
    setFecha(todayISO())
    setNota('')
  }, [open])

  useEffect(() => {
    const first = categoriasPara(tipo)[0]
    if (first) setCategoria(first.id as Categoria)
  }, [tipo])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const value = Number(cantidad.replace(',', '.'))
    if (!Number.isFinite(value) || value <= 0) return

    onSave({
      tipo,
      cantidad: value,
      categoria,
      fecha,
      nota: nota.trim() || undefined,
    })
    onClose()
  }

  return (
    <div className="modal-root" role="presentation">
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="modal-panel__header">
          <h2 id={titleId}>Nuevo movimiento</h2>
          <button type="button" className="modal-close" onClick={onClose}>
            ×
          </button>
        </header>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="tipo-toggle" role="group" aria-label="Tipo">
            <button
              type="button"
              className={`tipo-toggle__btn${tipo === 'gasto' ? ' is-active is-gasto' : ''}`}
              onClick={() => setTipo('gasto')}
            >
              Gasto
            </button>
            <button
              type="button"
              className={`tipo-toggle__btn${tipo === 'ingreso' ? ' is-active is-ingreso' : ''}`}
              onClick={() => setTipo('ingreso')}
            >
              Ingreso
            </button>
          </div>

          <label className="field">
            <span>Cantidad (€)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              required
              autoFocus
              placeholder="0,00"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
            />
          </label>

          <fieldset className="field field--cats">
            <legend>Categoría</legend>
            <div className="cat-grid">
              {categorias.map((cat) => {
                const Icon = cat.icon
                const selected = categoria === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`cat-chip${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => setCategoria(cat.id as Categoria)}
                  >
                    <Icon />
                    <span>{cat.label}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <label className="field">
            <span>Fecha</span>
            <input
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Nota (opcional)</span>
            <input
              type="text"
              maxLength={80}
              placeholder="Ej. café con Ana"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </label>

          <button type="submit" className="modal-submit">
            Guardar
          </button>
        </form>
      </div>
    </div>
  )
}
