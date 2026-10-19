import { APP_NAME } from '../lib/appName'

export function Estadisticas() {
  return (
    <section className="page">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Estadísticas</h1>
        <p className="page__lead">
          Tendencias de gasto, ahorro e inversión a lo largo del tiempo.
        </p>
      </header>

      <div className="empty-state">
        <div className="empty-state__icon" aria-hidden="true">
          ▢
        </div>
        <h2>Sin datos todavía</h2>
        <p>
          Cuando haya movimientos y portfolio, aquí aparecerán gráficos y
          métricas.
        </p>
      </div>
    </section>
  )
}
