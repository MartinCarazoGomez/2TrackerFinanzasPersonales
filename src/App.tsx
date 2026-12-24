import { useEffect, useRef } from 'react'
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { UpdateBanner } from './components/UpdateBanner'
import { MovimientosProvider } from './context/MovimientosContext'
import { PortfolioProvider } from './context/PortfolioContext'
import { PreferencesProvider } from './context/PreferencesContext'
import { ThemeProvider } from './context/ThemeContext'
import { ActivoDetalle } from './pages/ActivoDetalle'
import { Ajustes } from './pages/Ajustes'
import { Devengados } from './pages/Devengados'
import { MovimientoDetalle } from './pages/MovimientoDetalle'
import { Movimientos } from './pages/Movimientos'
import { Patrimonio } from './pages/Patrimonio'
import { Portfolio } from './pages/Portfolio'
import './App.css'

/** Al abrir la web, entra siempre en Gastos. Los detalles concretos se respetan. */
function StartOnGastos() {
  const navigate = useNavigate()
  const location = useLocation()
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const path = location.pathname
    const deepLink =
      path.startsWith('/movimiento/') || /^\/portfolio\/[^/]+$/.test(path)
    if (!deepLink && path !== '/') {
      navigate('/', { replace: true })
    }
  }, [location.pathname, navigate])

  return null
}

export default function App() {
  return (
    <ThemeProvider>
      <PreferencesProvider>
        <MovimientosProvider>
        <PortfolioProvider>
          {/* HashRouter: ideal para GitHub Pages sin configuración de servidor */}
          <HashRouter>
            <StartOnGastos />
            <div className="app-shell">
              <main className="app-main">
                <Routes>
                  <Route path="/" element={<Movimientos />} />
                  <Route path="/devengados" element={<Devengados />} />
                  <Route path="/movimiento/:id" element={<MovimientoDetalle />} />
                  <Route path="/portfolio" element={<Portfolio />} />
                  <Route path="/portfolio/:id" element={<ActivoDetalle />} />
                  <Route path="/patrimonio" element={<Patrimonio />} />
                  <Route path="/ajustes" element={<Ajustes />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
              <UpdateBanner />
              <BottomNav />
            </div>
          </HashRouter>
        </PortfolioProvider>
        </MovimientosProvider>
      </PreferencesProvider>
    </ThemeProvider>
  )
}
