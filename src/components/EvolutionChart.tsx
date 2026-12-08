import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { HIDDEN_MONEY } from '../lib/format'
import type { SeriesPoint } from '../lib/patrimonioSeries'
import './EvolutionChart.css'

const VB_W = 360
const VB_H = 196
const PAD_L = 8
const PAD_R = 8
const PAD_T = 18
const PAD_B = 28

type Props = {
  points: SeriesPoint[]
  color: string
  formatValue: (n: number) => string
  ariaLabel: string
  /** Rellena hasta cero. Gastos e ingresos. */
  baselineZero?: boolean
  emptyLabel?: string
  /** Segunda serie superpuesta (p. ej. gastos sobre ingresos). */
  overlayPoints?: SeriesPoint[]
  overlayColor?: string
  primaryTipLabel?: string
  overlayTipLabel?: string
  /** Sustituye la escala automática. Lo usa Ajustar en patrimonio. */
  yDomain?: { min: number; max: number }
}

export function EvolutionChart({
  points,
  color,
  formatValue,
  ariaLabel,
  baselineZero = false,
  emptyLabel = 'Sin datos en este periodo.',
  overlayPoints,
  overlayColor,
  primaryTipLabel,
  overlayTipLabel,
  yDomain,
}: Props) {
  const gid = `evo${useId().replace(/:/g, '')}`
  const hasOverlay =
    Array.isArray(overlayPoints) &&
    overlayPoints.length > 0 &&
    Boolean(overlayColor)

  const signature = [
    points.map((p) => `${p.date}:${p.value.toFixed(2)}`).join('|'),
    hasOverlay
      ? overlayPoints!.map((p) => `${p.date}:${p.value.toFixed(2)}`).join('|')
      : '',
  ].join('||')

  const [cursor, setCursor] = useState<{ sig: string; index: number | null }>({
    sig: '',
    index: null,
  })
  const active = cursor.sig === signature ? cursor.index : null

  function select(index: number | null) {
    setCursor({ sig: signature, index })
  }

  if (points.length === 0) {
    return (
      <div className="evo-chart evo-chart--empty">
        <p>{emptyLabel}</p>
      </div>
    )
  }

  const overlayAligned = hasOverlay
    ? alignOverlay(points, overlayPoints!)
    : null

  const values = [
    ...points.map((p) => p.value),
    ...(overlayAligned?.map((p) => p.value) ?? []),
  ]
  const { min, max } =
    yDomain && Number.isFinite(yDomain.min) && Number.isFinite(yDomain.max)
      ? yDomain
      : domain(values, baselineZero)
  const plotW = VB_W - PAD_L - PAD_R
  const plotH = VB_H - PAD_T - PAD_B
  const span = max - min || 1
  const scaleHidden =
    formatValue(1) === HIDDEN_MONEY && formatValue(2) === HIDDEN_MONEY

  const yOf = (v: number) => PAD_T + (1 - (v - min) / span) * plotH
  const xOf = (i: number) => {
    if (points.length <= 1) return PAD_L + plotW / 2
    return PAD_L + (i / (points.length - 1)) * plotW
  }

  const primaryPath = buildPaths(points, xOf, yOf, baselineZero ? yOf(0) : PAD_T + plotH)
  const overlayPath =
    overlayAligned && overlayColor
      ? buildPaths(
          overlayAligned,
          xOf,
          yOf,
          baselineZero ? yOf(0) : PAD_T + plotH,
        )
      : null

  const zeroY = yOf(0)
  const showZero = min < 0 && max > 0

  const labelIndexes = pickLabelIndexes(points.length)
  const marker = active ?? points.length - 1
  const showAllDots = points.length > 1 && points.length <= 16

  function indexFromEvent(e: PointerEvent<SVGSVGElement>): number {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return 0
    const x = ((e.clientX - rect.left) / rect.width) * VB_W
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < points.length; i++) {
      const dist = Math.abs(xOf(i) - x)
      if (dist < bestDist) {
        bestDist = dist
        best = i
      }
    }
    return best
  }

  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Escape') {
      return
    }
    e.preventDefault()
    if (e.key === 'Escape') {
      select(null)
      return
    }
    const current = active
    if (e.key === 'ArrowRight') {
      select(current == null ? 0 : Math.min(points.length - 1, current + 1))
      return
    }
    select(current == null ? points.length - 1 : Math.max(0, current - 1))
  }

  const tip = active != null ? points[active] : null
  const tipOverlay =
    active != null && overlayAligned ? overlayAligned[active] : null
  const tipX = tip ? (xOf(active ?? 0) / VB_W) * 100 : 0
  const tipY = tip ? (yOf(tip.value) / VB_H) * 100 : 0
  const xShift =
    tipX > 72 ? 'translateX(-100%)' : tipX < 28 ? 'translateX(0)' : 'translateX(-50%)'
  const yShift = tipY > 32 ? 'translateY(calc(-100% - 10px))' : 'translateY(12px)'

  return (
    <div className="evo-chart">
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        role="group"
        aria-label={`${ariaLabel}. Arrastra o usa las flechas para ver cada tramo.`}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          select(indexFromEvent(e))
        }}
        onPointerMove={(e) => {
          const captured = e.currentTarget.hasPointerCapture(e.pointerId)
          if (e.pointerType === 'mouse' || captured) select(indexFromEvent(e))
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId)
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') select(null)
        }}
        onKeyDown={onKeyDown}
      >
        <defs>
          <linearGradient id={`${gid}-a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
          {overlayColor ? (
            <linearGradient id={`${gid}-b`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={overlayColor} stopOpacity="0.26" />
              <stop offset="100%" stopColor={overlayColor} stopOpacity="0.02" />
            </linearGradient>
          ) : null}
        </defs>

        {[0, 0.5, 1].map((t) => {
          const y = PAD_T + t * plotH
          return (
            <line
              key={t}
              x1={PAD_L}
              x2={VB_W - PAD_R}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              aria-hidden="true"
            />
          )
        })}

        {showZero && (
          <line
            x1={PAD_L}
            x2={VB_W - PAD_R}
            y1={zeroY}
            y2={zeroY}
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
            aria-hidden="true"
          />
        )}

        <path d={primaryPath.area} fill={`url(#${gid}-a)`} aria-hidden="true" />
        {overlayPath && overlayColor ? (
          <path
            d={overlayPath.area}
            fill={`url(#${gid}-b)`}
            aria-hidden="true"
          />
        ) : null}

        <path
          d={primaryPath.line}
          fill="none"
          stroke={color}
          strokeWidth="2.25"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          aria-hidden="true"
        />
        {overlayPath && overlayColor ? (
          <path
            d={overlayPath.line}
            fill="none"
            stroke={overlayColor}
            strokeWidth="2.25"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            aria-hidden="true"
          />
        ) : null}

        {showAllDots &&
          points.map((p, i) =>
            i === marker ? null : (
              <circle
                key={`a-${p.date}-${i}`}
                cx={xOf(i)}
                cy={yOf(p.value)}
                r="2.5"
                fill={color}
                aria-hidden="true"
              />
            ),
          )}
        {showAllDots &&
          overlayAligned &&
          overlayColor &&
          overlayAligned.map((p, i) =>
            i === marker ? null : (
              <circle
                key={`b-${p.date}-${i}`}
                cx={xOf(i)}
                cy={yOf(p.value)}
                r="2.5"
                fill={overlayColor}
                aria-hidden="true"
              />
            ),
          )}

        {active != null && (
          <line
            x1={xOf(active)}
            x2={xOf(active)}
            y1={PAD_T}
            y2={PAD_T + plotH}
            stroke={color}
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
            aria-hidden="true"
          />
        )}

        <circle
          cx={xOf(marker)}
          cy={yOf(points[marker].value)}
          r="5"
          fill="var(--surface)"
          stroke={color}
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          aria-hidden="true"
        />
        {overlayAligned && overlayColor ? (
          <circle
            cx={xOf(marker)}
            cy={yOf(overlayAligned[marker].value)}
            r="5"
            fill="var(--surface)"
            stroke={overlayColor}
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            aria-hidden="true"
          />
        ) : null}

        <AxisText x={PAD_L} y={Math.max(12, PAD_T - 4)} anchor="start">
          {scaleHidden ? HIDDEN_MONEY : formatAxis(max)}
        </AxisText>
        {min === 0 ? (
          <AxisText x={PAD_L} y={PAD_T + plotH + 12} anchor="start">
            0
          </AxisText>
        ) : (
          <AxisText x={PAD_L} y={PAD_T + plotH - 6} anchor="start">
            {scaleHidden ? HIDDEN_MONEY : formatAxis(min)}
          </AxisText>
        )}

        {labelIndexes.map((i) => {
          const anchor =
            i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'
          const rawX = xOf(i)
          const x =
            anchor === 'start'
              ? Math.max(rawX, 2)
              : anchor === 'end'
                ? Math.min(rawX, VB_W - 2)
                : rawX
          return (
            <AxisText
              key={`${points[i].date}-${i}`}
              x={x}
              y={VB_H - 8}
              anchor={anchor}
            >
              {points[i].label}
            </AxisText>
          )
        })}
      </svg>

      {tip && (
        <div
          className="evo-chart__tip"
          role="status"
          style={{
            left: `${tipX}%`,
            top: `${tipY}%`,
            transform: `${xShift} ${yShift}`,
          }}
        >
          <span>{tip.detail}</span>
          {tipOverlay && overlayColor ? (
            <>
              <strong style={{ color }}>
                {primaryTipLabel ? `${primaryTipLabel} ` : ''}
                {formatValue(tip.value)}
              </strong>
              <strong style={{ color: overlayColor }}>
                {overlayTipLabel ? `${overlayTipLabel} ` : ''}
                {formatValue(tipOverlay.value)}
              </strong>
            </>
          ) : (
            <strong>{formatValue(tip.value)}</strong>
          )}
        </div>
      )}
    </div>
  )
}

function alignOverlay(
  primary: SeriesPoint[],
  overlay: SeriesPoint[],
): SeriesPoint[] {
  if (overlay.length === primary.length) return overlay
  const byDate = new Map(overlay.map((p) => [p.date, p]))
  return primary.map((p) => {
    const hit = byDate.get(p.date)
    return (
      hit ?? {
        date: p.date,
        label: p.label,
        detail: p.detail,
        value: 0,
      }
    )
  })
}

function buildPaths(
  points: SeriesPoint[],
  xOf: (i: number) => number,
  yOf: (v: number) => number,
  baseY: number,
): { line: string; area: string } {
  const coords =
    points.length === 1
      ? [
          { x: PAD_L, y: yOf(points[0].value) },
          { x: VB_W - PAD_R, y: yOf(points[0].value) },
        ]
      : points.map((p, i) => ({ x: xOf(i), y: yOf(p.value) }))

  const line = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')
  const last = coords[coords.length - 1]
  const first = coords[0]
  const area = `${line} L${last.x.toFixed(1)} ${baseY.toFixed(1)} L${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`
  return { line, area }
}

function AxisText({
  x,
  y,
  anchor,
  children,
}: {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  children: string
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize="11"
      fontWeight="600"
      fill="var(--muted)"
      stroke="var(--surface)"
      strokeWidth="4"
      paintOrder="stroke"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </text>
  )
}

/** Techo redondo: 1, 2, 5, 10, 20, 50, 100… */
function niceCeil(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 1
  const exp = Math.floor(Math.log10(n))
  const mag = 10 ** exp
  const norm = n / mag
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10
  return nice * mag
}

function domain(
  values: number[],
  _baselineZero: boolean,
): { min: number; max: number } {
  if (values.length === 0 || values.every((v) => v === 0)) {
    return { min: 0, max: 1 }
  }
  const dataMax = Math.max(...values)
  const dataMin = Math.min(...values)
  // Siempre 0 abajo si no hay negativos; arriba un tope redondo.
  if (dataMin >= 0) {
    return { min: 0, max: niceCeil(Math.max(dataMax, Number.EPSILON)) }
  }
  return {
    min: -niceCeil(Math.abs(dataMin)),
    max: niceCeil(Math.max(dataMax, Number.EPSILON)),
  }
}

function pickLabelIndexes(count: number): number[] {
  if (count <= 1) return [0]
  if (count <= 4) return Array.from({ length: count }, (_, i) => i)
  const slots = count > 18 ? 4 : 3
  const indexes: number[] = []
  for (let s = 0; s < slots; s++) {
    indexes.push(Math.round((s * (count - 1)) / (slots - 1)))
  }
  return [...new Set(indexes)]
}

function formatAxis(n: number): string {
  const abs = Math.abs(n)
  const sign = n < 0 ? '\u2212' : ''
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mill.`
  }
  if (abs >= 1000) {
    return `${sign}${(abs / 1000).toLocaleString('es-ES', {
      maximumFractionDigits: abs >= 10_000 ? 0 : 1,
    })} mil`
  }
  if (abs >= 100 || Number.isInteger(n)) {
    return `${sign}${Math.round(abs).toLocaleString('es-ES')}`
  }
  return `${sign}${abs.toLocaleString('es-ES', { maximumFractionDigits: 2 })}`
}
