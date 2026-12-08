import { SHEETS_CONFIG } from '../config/sheetsMapping'
import type { ActivoTipo } from '../types/portfolio'
import {
  getSheetsAppendConfig,
  type AppendResult,
} from './sheetsAppend'

export type TradeTipo = 'Compra' | 'Venta'

export type PortfolioTradeInput = {
  tipo: TradeTipo
  symbol: string
  name: string
  activoTipo: ActivoTipo
  mercado: string
  broker: string
  /** Divisa original del activo (columna Divisa). */
  divisa: string
  cantidad: number
  precioUnitario: number
  fecha: string
  hora?: string
  notas?: string
  /** 1 unidad de divisa → EUR (p. ej. 0.92 para USD). */
  tipoCambioEur: number
}

function round(n: number, digits = 8): number {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

function formatEurCell(n: number): string {
  return `${n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`
}

function formatNum(n: number, digits = 2): number | string {
  if (!Number.isFinite(n)) return ''
  return round(n, digits)
}

function todayParts(isoDate: string): { fecha: string; hora: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  const fecha = m ? isoDate.trim() : new Date().toISOString().slice(0, 10)
  const now = new Date()
  const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return { fecha, hora }
}

/** Campos con cabeceras exactas de Historial. */
export function tradeToHistorialFields(input: PortfolioTradeInput) {
  const col = SHEETS_CONFIG.patrimonio.historial.columns
  const { fecha, hora } = todayParts(input.fecha)
  const divisa = input.divisa.toUpperCase()
  const importeDivisa = round(input.cantidad * input.precioUnitario, 2)
  const fx =
    divisa === 'EUR' ? 1 : Number.isFinite(input.tipoCambioEur) ? input.tipoCambioEur : 1
  const importeEur = round(importeDivisa * fx, 2)

  return {
    [col.fecha]: fecha,
    [col.hora]: input.hora?.trim() || hora,
    [col.tipo]: input.tipo,
    [col.ticker]: input.symbol.trim().toUpperCase(),
    [col.nombre]: input.name.trim(),
    [col.mercado]: input.mercado.trim(),
    [col.broker]: input.broker.trim(),
    [col.divisa]: divisa,
    [col.cantidad]: formatNum(input.cantidad, 8),
    [col.precioUnitario]: formatNum(input.precioUnitario, 4),
    [col.importeDivisa]: formatNum(importeDivisa, 2),
    [col.tipoCambioEur]: formatNum(fx, 4),
    [col.importeEur]: formatEurCell(importeEur),
    [col.notas]: input.notas?.trim() || '',
  }
}

function positionPatch(input: PortfolioTradeInput) {
  const divisa = input.divisa.toUpperCase()
  const importeDivisa = round(input.cantidad * input.precioUnitario, 2)
  const fx =
    divisa === 'EUR' ? 1 : Number.isFinite(input.tipoCambioEur) ? input.tipoCambioEur : 1
  const importeEur = round(importeDivisa * fx, 2)
  const signedQty = input.tipo === 'Venta' ? -input.cantidad : input.cantidad
  const signedCostDiv = input.tipo === 'Venta' ? -importeDivisa : importeDivisa
  const signedCostEur = input.tipo === 'Venta' ? -importeEur : importeEur

  const isCrypto = input.activoTipo === 'crypto'
  const cfg = SHEETS_CONFIG.patrimonio

  if (isCrypto) {
    const c = cfg.cripto.columns
    return {
      sheetGid: cfg.cripto.gid,
      ticker: input.symbol.trim().toUpperCase(),
      deltaCantidad: signedQty,
      deltaCosteDivisa: signedCostDiv,
      deltaCosteEur: signedCostEur,
      precioUnitario: input.precioUnitario,
      tipo: input.tipo,
      seed: {
        [c.ticker]: input.symbol.trim().toUpperCase(),
        [c.nombre]: input.name.trim(),
        [c.plataforma]: input.broker.trim() || '—',
        [c.divisa]: divisa,
        [c.cantidad]: formatNum(input.cantidad, 8),
        [c.precioMedio]: formatNum(input.precioUnitario, 4),
        [c.precioActual]: formatNum(input.precioUnitario, 4),
        [c.costeDivisa]: formatNum(importeDivisa, 2),
        [c.valorDivisa]: formatNum(importeDivisa, 2),
        [c.tipoCambioEur]: formatNum(fx, 4),
        [c.valorEur]: formatEurCell(importeEur),
        [c.gananciaEur]: formatEurCell(0),
      },
      keys: {
        ticker: c.ticker,
        cantidad: c.cantidad,
        precioMedio: c.precioMedio,
        costeDivisa: c.costeDivisa,
        valorDivisa: c.valorDivisa,
        tipoCambioEur: c.tipoCambioEur,
        valorEur: c.valorEur,
        gananciaEur: c.gananciaEur,
      },
    }
  }

  const p = cfg.posiciones.columns
  return {
    sheetGid: cfg.posiciones.gid,
    ticker: input.symbol.trim().toUpperCase(),
    deltaCantidad: signedQty,
    deltaCosteDivisa: signedCostDiv,
    deltaCosteEur: signedCostEur,
    precioUnitario: input.precioUnitario,
    tipo: input.tipo,
    seed: {
      [p.ticker]: input.symbol.trim().toUpperCase(),
      [p.nombre]: input.name.trim(),
      [p.mercado]: input.mercado.trim() || 'EE. UU.',
      [p.broker]: input.broker.trim() || '—',
      [p.divisa]: divisa,
      [p.cantidad]: formatNum(input.cantidad, 8),
      [p.precioMedio]: formatNum(input.precioUnitario, 4),
      [p.precioActual]: formatNum(input.precioUnitario, 4),
      [p.costeDivisa]: formatNum(importeDivisa, 2),
      [p.costeEur]: formatEurCell(importeEur),
      [p.valorDivisa]: formatNum(importeDivisa, 2),
      [p.tipoCambioEur]: formatNum(fx, 4),
      [p.valorEur]: formatEurCell(importeEur),
      [p.gananciaEur]: formatEurCell(0),
      [p.rentabilidad]: '0%',
      [p.notas]: 'Posición abierta',
    },
    keys: {
      ticker: p.ticker,
      cantidad: p.cantidad,
      precioMedio: p.precioMedio,
      costeDivisa: p.costeDivisa,
      costeEur: p.costeEur,
      valorDivisa: p.valorDivisa,
      tipoCambioEur: p.tipoCambioEur,
      valorEur: p.valorEur,
      gananciaEur: p.gananciaEur,
      rentabilidad: p.rentabilidad,
      notas: p.notas,
    },
  }
}

/**
 * Escribe Compra/Venta en Historial y actualiza Acciones/Cripto.
 * Requiere Apps Script actualizado (scripts/sheets-append.gs) con permiso
 * sobre el spreadsheet de patrimonio (openById).
 */
export async function appendPortfolioTrade(
  input: PortfolioTradeInput,
): Promise<AppendResult> {
  const { url, token } = getSheetsAppendConfig()
  if (!url || !token) {
    return {
      ok: false,
      skipped: true,
      error:
        'Falta configurar la URL y el token de Apps Script en Ajustes.',
    }
  }

  const cfg = SHEETS_CONFIG.patrimonio
  const body = {
    token,
    action: 'trade',
    spreadsheetId: cfg.spreadsheetId,
    historialGid: cfg.historial.gid,
    fields: tradeToHistorialFields(input),
    position: positionPatch(input),
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    })
    const text = await res.text()
    let parsed: { ok?: boolean; error?: string } | null = null
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string }
    } catch {
      /* Apps Script a veces devuelve HTML de login */
    }

    if (!res.ok || !parsed?.ok) {
      return {
        ok: false,
        error:
          parsed?.error ||
          `No se pudo escribir la operación (HTTP ${res.status}). Revisa Apps Script y el acceso al spreadsheet de patrimonio.`,
      }
    }
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Error de red al escribir la operación',
    }
  }
}
