import type { JSX } from 'react'
import { NavLink } from 'react-router-dom'
import './BottomNav.css'

const tabs: {
  to: string
  label: string
  icon: () => JSX.Element
  end?: boolean
}[] = [
  { to: '/', label: 'Movimientos', icon: IconMovimientos, end: true },
  { to: '/portfolio', label: 'Portfolio', icon: IconPortfolio },
  { to: '/estadisticas', label: 'Estadísticas', icon: IconStats },
  { to: '/ajustes', label: 'Ajustes', icon: IconSettings },
]

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`
          }
        >
          <Icon />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function IconMovimientos() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M3 5h18v2H3V5zm0 6h12v2H3v-2zm0 6h18v2H3v-2z"
      />
    </svg>
  )
}

function IconPortfolio() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 6h6v6H4V6zm10 0h6v4h-6V6zM4 14h6v6H4v-6zm10 2h6v4h-6v-4z"
      />
    </svg>
  )
}

function IconStats() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M5 19V9h3v10H5zm6 0V5h3v14h-3zm6 0v-6h3v6h-3z"
      />
    </svg>
  )
}

function IconSettings() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm9.4 3.1-1.6-.3a6.9 6.9 0 0 0-.6-1.5l.9-1.4-1.4-1.4-1.4.9a6.9 6.9 0 0 0-1.5-.6l-.3-1.6h-2l-.3 1.6a6.9 6.9 0 0 0-1.5.6l-1.4-.9-1.4 1.4.9 1.4a6.9 6.9 0 0 0-.6 1.5l-1.6.3v2l1.6.3c.1.5.3 1 .6 1.5l-.9 1.4 1.4 1.4 1.4-.9c.5.3 1 .5 1.5.6l.3 1.6h2l.3-1.6c.5-.1 1-.3 1.5-.6l1.4.9 1.4-1.4-.9-1.4c.3-.5.5-1 .6-1.5l1.6-.3v-2z"
      />
    </svg>
  )
}
