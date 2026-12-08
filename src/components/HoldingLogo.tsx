import { useEffect, useMemo, useState } from 'react'
import { marketForTicker } from '../data/priceHistory'
import type { ActivoTipo } from '../types/portfolio'

const COIN_LOGOS: Record<string, string> = {
  BTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  ETH: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  SOL: 'https://assets.coingecko.com/coins/images/4128/small/solana.png',
}

type BrandLogo = {
  test: (name: string, symbol: string) => boolean
  urls: string[]
}

function favicon(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
}

function clearbit(domain: string): string {
  return `https://logo.clearbit.com/${domain}`
}

/** Cuentas de efectivo / bancos (tipo divisa en Portfolio). */
const CASH_BRANDS: BrandLogo[] = [
  {
    test: (name) => /trade\s*republic/i.test(name),
    urls: [clearbit('traderepublic.com'), favicon('traderepublic.com')],
  },
  {
    test: (name) => /revolut/i.test(name),
    urls: [clearbit('revolut.com'), favicon('revolut.com')],
  },
  {
    test: (name, symbol) =>
      /\byums\b/i.test(name) ||
      /the\s*fork|la\s*fourchette/i.test(name) ||
      symbol.toUpperCase() === 'YUMS',
    urls: [
      clearbit('thefork.com'),
      favicon('thefork.es'),
      favicon('thefork.com'),
    ],
  },
  {
    test: (name) => /\bcash\b|efectivo/i.test(name),
    urls: [`${import.meta.env.BASE_URL}logos/cash.svg`],
  },
]

function cashBrandUrls(name: string, symbol: string): string[] {
  for (const brand of CASH_BRANDS) {
    if (brand.test(name, symbol)) return brand.urls
  }
  return []
}

function candidates(symbol: string, tipo: ActivoTipo, name: string): string[] {
  const upper = symbol.trim().toUpperCase()

  if (tipo === 'divisa') {
    const brand = cashBrandUrls(name, symbol)
    if (brand.length > 0) return brand
    // Otras cuentas cash: intenta logo por nombre de dominio aproximado.
    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '')
    if (slug.length >= 3) {
      return [favicon(`${slug}.com`), clearbit(`${slug}.com`)]
    }
    return []
  }

  if (tipo === 'crypto' || COIN_LOGOS[upper]) {
    return COIN_LOGOS[upper] ? [COIN_LOGOS[upper]] : []
  }
  const market = marketForTicker(symbol)
  const yahoo = market?.kind === 'yahoo' ? market.id : ''
  const bare = symbol.includes(':') ? symbol.slice(symbol.indexOf(':') + 1) : symbol
  const urls: string[] = []
  if (yahoo) urls.push(`https://assets.parqet.com/logos/symbol/${encodeURIComponent(yahoo)}`)
  if (bare && bare !== yahoo) {
    urls.push(`https://assets.parqet.com/logos/symbol/${encodeURIComponent(bare)}`)
  }
  if (bare) {
    urls.push(
      `https://companiesmarketcap.com/img/company-logos/64/${encodeURIComponent(bare.toUpperCase())}.png`,
    )
  }
  return urls
}

function initials(name: string, symbol: string): string {
  const words = name
    .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const letters = words.slice(0, 2).map((word) => word[0] ?? '')
  const text = letters.join('').toUpperCase()
  return text || symbol.slice(0, 2).toUpperCase()
}

export function HoldingLogo({
  symbol,
  tipo,
  name,
}: {
  symbol: string
  tipo: ActivoTipo
  name: string
}) {
  const urls = useMemo(() => candidates(symbol, tipo, name), [symbol, tipo, name])
  const [index, setIndex] = useState(0)
  useEffect(() => {
    setIndex(0)
  }, [symbol, tipo, name])

  if (index >= urls.length) {
    const cashFallback = tipo === 'divisa' && /\bcash\b|efectivo/i.test(name)
    return (
      <span
        className={`holding-logo holding-logo--fallback${cashFallback ? ' holding-logo--cash' : ''}`}
        aria-hidden="true"
      >
        {cashFallback ? '💵' : initials(name, symbol)}
      </span>
    )
  }
  return (
    <img
      className="holding-logo"
      src={urls[index]}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setIndex((current) => current + 1)}
    />
  )
}
