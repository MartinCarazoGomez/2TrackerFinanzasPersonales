import { useState } from 'react'
import { marketForTicker } from '../data/priceHistory'
import type { ActivoTipo } from '../types/portfolio'

const COIN_LOGOS: Record<string, string> = {
  BTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  ETH: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  SOL: 'https://assets.coingecko.com/coins/images/4128/small/solana.png',
}

function candidates(symbol: string, tipo: ActivoTipo): string[] {
  const upper = symbol.trim().toUpperCase()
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
  const urls = candidates(symbol, tipo)
  const [index, setIndex] = useState(0)
  if (index >= urls.length) {
    return (
      <span className="holding-logo holding-logo--fallback" aria-hidden="true">
        {initials(name, symbol)}
      </span>
    )
  }
  return (
    <img
      className="holding-logo"
      src={urls[index]}
      alt=""
      onError={() => setIndex((current) => current + 1)}
    />
  )
}
