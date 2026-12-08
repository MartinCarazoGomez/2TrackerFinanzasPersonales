import {
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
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
const VB_H = 220
const PAD_L = 8
const PAD_R = 8
const PAD_T = 28
const PAD_B = 26
const SCRUB_R = 5.5
const SCRUB_GAP = 4.5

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
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [markerTip, setMarkerTip] = useState<number | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)

  if (points.length === 0) return null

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
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${xOf(index).toFixed(1)} ${yOf(point.value).toFixed(1)}`,
    )
    .join(' ')
  const area = `${line} L${xOf(points.length - 1).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L${xOf(0).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`

  const placed = markers.flatMap((marker) => {
    let index = -1
    for (let i = 0; i < points.length; i++) {
      if (points[i].date <= marker.date) index = i
      else break
    }
    if (index < 0) return []
    if (
      points[index].date < marker.date &&
      daysBetween(points[index].date, marker.date) > 7
    ) {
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
  const tip = markerTip != null ? dots[markerTip] : null
  const scrubPoint = scrub != null ? points[scrub] : null
  const scrubX = scrub != null ? xOf(scrub) : 0
  const scrubY = scrubPoint ? yOf(scrubPoint.value) : 0
  const labelLeft = scrubX > VB_W * 0.38
  const gap = SCRUB_R + SCRUB_GAP
  const lineTop = PAD_T
  const lineBottom = PAD_T + plotH

  function indexFromClientX(clientX: number): number {
    const svg = svgRef.current
    if (!svg || points.length <= 1) return 0
    const rect = svg.getBoundingClientRect()
    const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0
    const x = Math.min(VB_W, Math.max(0, ratio * VB_W))
    const t = (x - PAD_L) / plotW
    const raw = t * (points.length - 1)
    return Math.min(points.length - 1, Math.max(0, Math.round(raw)))
  }

  function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    setScrub(indexFromClientX(e.clientX))
  }

  function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.pointerType === 'mouse' && e.buttons === 0 && scrub == null) return
    const captured = e.currentTarget.hasPointerCapture(e.pointerId)
    if (e.pointerType === 'mouse' || captured || scrub != null) {
      setScrub(indexFromClientX(e.clientX))
    }
  }

  function onPointerUp(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  function onPointerLeave(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.pointerType !== 'touch' && !e.currentTarget.hasPointerCapture(e.pointerId)) {
      setScrub(null)
    }
  }

  return (
    <div className="asset-chart">
      <div className="asset-chart__bar">
        <h2>Evolución</h2>
        <button type="button" onClick={onToggleMode}>
          {mode === 'eur' ? 'Euro' : `Divisa original · ${currencyLabel}`}
        </button>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        role="img"
        aria-label="Evolución del precio. Arrastra para ver fecha y cotización."
        className="asset-chart__svg"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeave}
      >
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
        <text x={PAD_L} y={14} fontSize="11" fontWeight="600" fill="var(--muted)">
          {formatValue(yMax)}
        </text>
        <text
          x={PAD_L}
          y={PAD_T + plotH - 6}
          fontSize="11"
          fontWeight="600"
          fill="var(--muted)"
        >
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
            textAnchor={
              index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'
            }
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
              r={markerTip === i ? 6 : 4.5}
              fill={MARKER_COLOR[dot.kind]}
              stroke="#fff"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
              style={{ cursor: 'pointer' }}
              onPointerEnter={() => setMarkerTip(i)}
              onPointerLeave={() =>
                setMarkerTip((current) => (current === i ? null : current))
              }
            >
              <title>{dot.label}</title>
            </circle>
          )
        })}

        {scrubPoint ? (
          <g className="asset-chart__scrub" pointerEvents="none">
            {scrubY - gap > lineTop ? (
              <line
                x1={scrubX}
                x2={scrubX}
                y1={lineTop}
                y2={scrubY - gap}
                stroke={color}
                strokeWidth="1.35"
                strokeOpacity="0.85"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            {scrubY + gap < lineBottom ? (
              <line
                x1={scrubX}
                x2={scrubX}
                y1={scrubY + gap}
                y2={lineBottom}
                stroke={color}
                strokeWidth="1.35"
                strokeOpacity="0.85"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            <circle
              cx={scrubX}
              cy={scrubY}
              r={SCRUB_R}
              fill="var(--surface)"
              stroke={color}
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={labelLeft ? scrubX - SCRUB_R - 6 : scrubX + SCRUB_R + 6}
              y={scrubY - SCRUB_R - 10}
              textAnchor={labelLeft ? 'end' : 'start'}
              fontSize="11"
              fontWeight="700"
              fill="var(--text)"
            >
              {fullDate(scrubPoint.date)}
            </text>
            <text
              x={labelLeft ? scrubX - SCRUB_R - 6 : scrubX + SCRUB_R + 6}
              y={scrubY - SCRUB_R + 4}
              textAnchor={labelLeft ? 'end' : 'start'}
              fontSize="12"
              fontWeight="750"
              fill={color}
            >
              {formatValue(scrubPoint.value)}
            </text>
          </g>
        ) : null}
      </svg>
      {tip ? <p className="asset-chart__tip">{tip.label}</p> : null}
      {scrubPoint ? (
        <p className="asset-chart__scrub-live" role="status">
          {fullDate(scrubPoint.date)} · {formatValue(scrubPoint.value)}
        </p>
      ) : (
        <p className="asset-chart__hint">Toca y arrastra la gráfica para ver el precio.</p>
      )}
      <ul className="asset-chart__legend">
        <li>
          <i style={{ background: MARKER_COLOR.compra }} /> Compras
        </li>
        <li>
          <i style={{ background: MARKER_COLOR.venta }} /> Ventas
        </li>
        <li>
          <i style={{ background: MARKER_COLOR.dividendo }} /> Dividendos
        </li>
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

function fullDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return iso
  return new Date(year, month - 1, day).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const left = Date.UTC(ay, (am || 1) - 1, ad || 1)
  const right = Date.UTC(by, (bm || 1) - 1, bd || 1)
  return Math.round((right - left) / 86_400_000)
}
