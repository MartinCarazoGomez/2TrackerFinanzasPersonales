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

export function MovimientoFilterBar({
  filtro,
  ques,
  activo,
  onTipo,
  onQue,
  onReset,
}: Props) {
  return (
    <div className="mov-filter">
      <div className="mov-filter__head">
        <span className="mov-filter__label">Filtrar</span>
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
  )
}
