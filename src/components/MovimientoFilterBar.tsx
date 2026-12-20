import { useEffect, useId, useRef, useState } from 'react'
import {
  TIPO_VISTA_OPCIONES,
  type TipoVistaFiltro,
  type VistaFiltro,
} from '../lib/movimientoVistaFilter'
import './MovimientoFilterBar.css'

type Props = {
  filtro: VistaFiltro
  ques: string[]
  activo: boolean
  onTipo: (tipo: TipoVistaFiltro) => void
  onQue: (que: string) => void
  onReset: () => void
}

function FilterGlyph() {
  return (
    <svg
      className="mov-filter__glyph"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4 7h16" />
      <path d="M7 12h10" />
      <path d="M10 17h4" />
    </svg>
  )
}

export function MovimientoFilterBar({
  filtro,
  ques,
  activo,
  onTipo,
  onQue,
  onReset,
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current
      if (!root) return
      if (event.target instanceof Node && root.contains(event.target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="mov-filter" ref={rootRef}>
      <button
        type="button"
        className={`mov-filter__btn${activo ? ' is-active' : ''}${open ? ' is-open' : ''}`}
        aria-label="Filtros"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <FilterGlyph />
      </button>

      {open ? (
        <div
          className="mov-filter__panel"
          id={panelId}
          role="dialog"
          aria-label="Filtros"
        >
          <div className="mov-filter__head">
            <span className="mov-filter__label">Filtros</span>
            {activo ? (
              <button
                type="button"
                className="mov-filter__reset"
                onClick={onReset}
              >
                Quitar filtro
              </button>
            ) : null}
          </div>

          <div
            className="mov-filter__row"
            role="tablist"
            aria-label="Tipo de operación"
          >
            {TIPO_VISTA_OPCIONES.map((opcion) => {
              const selected = filtro.tipo === opcion.id
              return (
                <button
                  key={opcion.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`mov-filter__chip${selected ? ' is-active' : ''}`}
                  onClick={() => onTipo(opcion.id)}
                >
                  {opcion.label}
                </button>
              )
            })}
          </div>

          {ques.length > 0 ? (
            <div
              className="mov-filter__row"
              role="tablist"
              aria-label="Qué"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filtro.que === 'todos'}
                className={`mov-filter__chip${filtro.que === 'todos' ? ' is-active' : ''}`}
                onClick={() => onQue('todos')}
              >
                Todas
              </button>
              {ques.map((que) => {
                const selected =
                  filtro.que.trim().toLowerCase() === que.trim().toLowerCase()
                return (
                  <button
                    key={que}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`mov-filter__chip${selected ? ' is-active' : ''}`}
                    onClick={() => onQue(que)}
                  >
                    {que}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
