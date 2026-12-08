import { useId, useState } from 'react'
import './AssetPriceChart.css'

export type AssetPoint = { date: string; value: number }
export type AssetMarkerKind = 'compra' | 'venta' | 'dividendo'
export type AssetMarker = {
  date: string
  kind: AssetMarkerKind
  label: string
}

const MARKER_COLOR: Record<AssetMarkerKind, string> = {
  compra: '#15803d',
  venta: '#be123c',
  dividendo: '#eab308',
}

const VB_W = 360
const VB_H = 210
const PAD_L = 8
const PAD_R = 8
const PAD_T = 16
const PAD_B = 26

type Props = {
  points: AssetPoint[]
  markers: AssetMarker[]
  color: string
  formatValue: (n: number) => string
  currencyLabel: string
  mode: 'eur' | 'origen'
  onToggleMode: () => void
}

export function AssetPriceChart({
  points,
  markers,
  color,
  formatValue,
  currencyLabel,
  mode,
  onToggleMode,
}: Props) {
  const gid = `asset${useId().replace(/:/g, '')}`
  const [active, setActive] = useState<number | null>(null)

  const values = points.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = (max - min) * 0.08 || Math.abs(max) * 0.04 || 1
  const yMin = min - pad
  const yMax = max + pad
  const plotW = VB_W - PAD_L - PAD_R
  const plotH = VB_H - PAD_T - PAD_B
  const span = yMax - yMin || 1

  const xOf = (index: number) => {
    if (points.length <= 1) return PAD_L + plotW / 2
    return PAD_L + (index / (points.length - 1)) * plotW
  }
  const yOf = (value: number) => PAD_T + (1 - (value - yMin) / span) * plotH

  const line = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${xOf(index).toFixed(1)} ${yOf(point.value).toFixed(1)}`)
    .join(' ')
  const area = `${line} L${xOf(points.length - 1).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L${xOf(0).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`

  const placed = markers.flatMap((marker) => {
    let index = -1
    for (let i = 0; i < points.length; i++) {
      if (points[i].date <= marker.date) index = i
      else break
    }
    if (index < 0) return []
    if (points[index].date < marker.date && daysBetween(points[index].date, marker.date) > 7) {
      return []
    }
    return [{ ...marker, index, value: points[index].value }]
  })

  const byIndex = new Map<number, number>()
  const dots = placed.map((marker) => {
    const slot = byIndex.get(marker.index) ?? 0
    byIndex.set(marker.index, slot + 1)
    return { ...marker, slot }
  })

  const labels = labelIndexes(points.length)
  const tip = active != null ? dots[active] : null

  return (
    <div className="asset-chart">
      <div className="asset-chart__bar">
        <h2>Evolución</h2>
        <button type="button" onClick={onToggleMode}>
          {mode === 'eur' ? 'Euro' : `Divisa original · ${currencyLabel}`}
        </button>
      </div>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label="Evolución del precio">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => (
          <line
            key={t}
            x1={PAD_L}
            x2={VB_W - PAD_R}
            y1={PAD_T + t * plotH}
            y2={PAD_T + t * plotH}
            stroke="var(--border)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth="2.25"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <text x={PAD_L} y={12} fontSize="11" fontWeight="600" fill="var(--muted)">
          {formatValue(yMax)}
        </text>
        <text x={PAD_L} y={PAD_T + plotH - 6} fontSize="11" fontWeight="600" fill="var(--muted)">
          {formatValue(yMin)}
        </text>
        {labels.map((index) => (
          <text
            key={points[index].date}
            x={xOf(index)}
            y={VB_H - 6}
            fontSize="11"
            fontWeight="600"
            fill="var(--muted)"
            textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
          >
            {shortDate(points[index].date)}
          </text>
        ))}
        {dots.map((dot, i) => {
          const count = byIndex.get(dot.index) ?? 1
          const shift = (dot.slot - (count - 1) / 2) * 7
          return (
            <circle
              key={`${dot.kind}-${dot.date}-${i}`}
              cx={xOf(dot.index) + shift}
              cy={yOf(dot.value)}
              r={active === i ? 6 : 4.5}
              fill={MARKER_COLOR[dot.kind]}
              stroke="#fff"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
              style={{ cursor: 'pointer' }}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive((current) => (current === i ? null : current))}
            >
              <title>{dot.label}</title>
            </circle>
          )
        })}
      </svg>
      {tip ? <p className="asset-chart__tip">{tip.label}</p> : null}
      <ul className="asset-chart__legend">
        <li><i style={{ background: MARKER_COLOR.compra }} /> Compras</li>
        <li><i style={{ background: MARKER_COLOR.venta }} /> Ventas</li>
        <li><i style={{ background: MARKER_COLOR.dividendo }} /> Dividendos</li>
      </ul>
    </div>
  )
}

function labelIndexes(count: number): number[] {
  if (count <= 1) return [0]
  if (count === 2) return [0, 1]
  return [0, Math.round((count - 1) / 2), count - 1]
}

function shortDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return iso
  return new Date(year, month - 1, day).toLocaleDateString('es-ES', {
    month: 'short',
    year: '2-digit',
  })
}

function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const left = Date.UTC(ay, (am || 1) - 1, ad || 1)
  const right = Date.UTC(by, (bm || 1) - 1, bd || 1)
  return Math.round((right - left) / 86_400_000)
}
