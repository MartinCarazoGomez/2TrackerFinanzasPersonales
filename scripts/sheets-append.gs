/**
 * Tracker Finanzas Personales — añadir fila / operación a Sheets.
 *
 * INSTALACIÓN (una vez, ~2 min):
 * 1. Abre tu Google Sheet de GASTOS (o un Apps Script con acceso a ambas hojas).
 * 2. Extensiones → Apps Script.
 * 3. Borra el código por defecto, pega TODO este archivo.
 * 4. Cambia APPEND_TOKEN a un secreto tuyo (el mismo que pondrás en Ajustes).
 * 5. Guardar (Ctrl/Cmd+S).
 * 6. Implementar → Nueva implementación → Tipo: Aplicación web
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier persona
 * 7. Copiar la URL (.../exec) y pegarla en la app → Ajustes → Escritura Sheets.
 *
 * Tras cambiar el token o el código: Implementar → Administrar → Nueva versión.
 *
 * action: 'append' (default) → añade una fila (movimientos).
 * action: 'trade' → Historial + actualiza Acciones/Cripto en el spreadsheet de patrimonio.
 */

var APPEND_TOKEN = 'cambia-este-token'

function doGet() {
  return json_({ ok: true, service: 'tracker-finanzas-append' })
}

function doPost(e) {
  var data = null
  try {
    var raw = e && e.postData ? e.postData.contents : ''
    if (!raw) {
      return json_({
        ok: false,
        error: 'El POST llegó vacío. Apps Script no recibió el cuerpo.',
        step: 'parse',
        reason: 'empty_body',
      })
    }
    try {
      data = JSON.parse(raw)
    } catch (parseErr) {
      return json_({
        ok: false,
        error: 'JSON inválido en el POST: ' + String(parseErr),
        step: 'parse',
      })
    }
    var got = String(data && data.token != null ? data.token : '').trim()
    var want = String(APPEND_TOKEN || '').trim()
    if (!got || got !== want) {
      return json_({
        ok: false,
        error: 'unauthorized',
        reason: !got ? 'missing_token' : 'token_mismatch',
        step: 'token',
        action: data && data.action ? String(data.action) : '',
        // Solo longitudes: ayuda a ver espacios/pegados distintos sin filtrar el secreto.
        gotLength: got.length,
        wantLength: want.length,
      })
    }

    // Solo comprueba URL + token (+ acceso a la hoja si viene spreadsheetId).
    if (data.action === 'ping') {
      var pingPayload = {
        ok: true,
        service: 'tracker-finanzas-append',
        ping: true,
        action: 'ping',
      }
      if (data.spreadsheetId) {
        var pingSs = openSpreadsheet_(data.spreadsheetId)
        var pingSheet = resolveSheet_(pingSs, data)
        if (!pingSheet) {
          return json_({
            ok: false,
            error:
              'No se encontró la pestaña de entrada (gid ' +
              String(data.gid) +
              ').',
            step: 'resolveSheet',
            action: 'ping',
            gid: data.gid,
            spreadsheetId: data.spreadsheetId,
          })
        }
        pingPayload.sheetName = pingSheet.getName()
        pingPayload.gid = pingSheet.getSheetId()
        pingPayload.lastRow = pingSheet.getLastRow()
      }
      return json_(pingPayload)
    }

    if (data.action === 'trade') {
      return handleTrade_(data)
    }

    var ss = data.spreadsheetId
      ? openSpreadsheet_(data.spreadsheetId)
      : SpreadsheetApp.getActiveSpreadsheet()
    if (!ss) {
      return json_({
        ok: false,
        error: 'No se pudo abrir el spreadsheet.',
        step: 'openSpreadsheet',
        action: 'append',
        spreadsheetId: data.spreadsheetId || '',
      })
    }
    var sheet = resolveSheet_(ss, data)
    if (!sheet) {
      return json_({
        ok: false,
        error:
          'No se encontró la pestaña de entrada (gid ' +
          String(data.gid) +
          ').',
        step: 'resolveSheet',
        action: 'append',
        gid: data.gid,
        spreadsheetId: data.spreadsheetId || '',
      })
    }
    appendFields_(sheet, data.fields || {})
    return json_({
      ok: true,
      sheetName: sheet.getName(),
      gid: sheet.getSheetId(),
      lastRow: sheet.getLastRow(),
    })
  } catch (err) {
    return json_({
      ok: false,
      error: String(err),
      step: 'doPost',
      action: data && data.action ? String(data.action) : 'append',
      gid: data && data.gid != null ? data.gid : '',
      spreadsheetId: data && data.spreadsheetId ? String(data.spreadsheetId) : '',
    })
  }
}

function openSpreadsheet_(id) {
  try {
    return SpreadsheetApp.openById(id)
  } catch (err) {
    throw new Error(
      'Sin permiso para abrir el Excel (' +
        id +
        '). Abre Apps Script → Ejecutar doGet una vez y acepta permisos, o asegúrate de que la cuenta del script tenga acceso a la hoja. Detalle: ' +
        String(err),
    )
  }
}

function handleTrade_(data) {
  if (!data.spreadsheetId) {
    return json_({
      ok: false,
      error: 'missing spreadsheetId',
      step: 'trade',
      action: 'trade',
    })
  }
  var ss = SpreadsheetApp.openById(data.spreadsheetId)
  var hist = resolveSheet_(ss, { gid: data.historialGid })
  if (!hist) {
    return json_({
      ok: false,
      error: 'historial sheet not found',
      step: 'tradeHistorial',
      action: 'trade',
      gid: data.historialGid,
      spreadsheetId: data.spreadsheetId,
    })
  }
  appendFields_(hist, data.fields || {})

  var pos = data.position
  if (pos && pos.sheetGid != null) {
    var posSheet = resolveSheet_(ss, { gid: pos.sheetGid })
    if (!posSheet) {
      return json_({
        ok: false,
        error: 'position sheet not found',
        step: 'tradePosition',
        action: 'trade',
        gid: pos.sheetGid,
        spreadsheetId: data.spreadsheetId,
      })
    }
    upsertPosition_(posSheet, pos)
  }
  return json_({ ok: true, sheetName: hist.getName() })
}

function resolveSheet_(ss, data) {
  if (data && data.gid != null) {
    var sheets = ss.getSheets()
    for (var i = 0; i < sheets.length; i++) {
      if (String(sheets[i].getSheetId()) === String(data.gid)) {
        return sheets[i]
      }
    }
  }
  if (data && data.sheetName) {
    var named = ss.getSheetByName(data.sheetName)
    if (named) return named
  }
  // gid 0 es la primera pestaña de entrada en Gastos Martin.
  return ss.getSheets()[0]
}

function isFormulaHeader_(key) {
  return key === 'Importe (EUR)'
}

function appendFields_(sheet, fields) {
  var lastCol = Math.max(sheet.getLastColumn(), 1)
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
  // «Importe (EUR)» es fórmula. Nunca se pisa con un valor.
  // El resto de columnas no enviadas también copian fórmula si la hay encima.
  // «Hora Registro» guarda el instante de la petición, para la cronología.
  var formulaCols = []
  var row = headers.map(function (header, idx) {
    var key = String(header || '').trim()
    if (!key) return ''
    if (isFormulaHeader_(key)) {
      formulaCols.push(idx + 1)
      return ''
    }
    if (key === 'Hora Registro') {
      var sent = Object.prototype.hasOwnProperty.call(fields, key)
        ? fields[key]
        : ''
      if (sent !== '' && sent != null) return sent
      var now = new Date()
      var pad = function (n) { return (n < 10 ? '0' : '') + n }
      return pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())
    }
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      return fields[key]
    }
    formulaCols.push(idx + 1)
    return ''
  })
  // No usar appendRow: Sheets cuenta formato/celdas vacías y salta a la fila 1000+.
  // Escribe en la primera fila libre tras el último valor real de la columna A.
  // getRange(row, column, numRows, numColumns) — 3º/4º son tamaños, no índices finales.
  var nextRow = findNextDataRow_(sheet)
  sheet.getRange(nextRow, 1, 1, row.length).setValues([row])

  var prevRow = nextRow - 1
  if (prevRow >= 2 && formulaCols.length > 0) {
    for (var i = 0; i < formulaCols.length; i++) {
      var col = formulaCols[i]
      try {
        var prevCell = sheet.getRange(prevRow, col)
        if (prevCell.getFormula()) {
          prevCell.copyTo(
            sheet.getRange(nextRow, col),
            SpreadsheetApp.CopyPasteType.PASTE_FORMULA,
            false,
          )
        }
      } catch (copyErr) {
        // La fila ya está escrita: no tumbar el alta si falla copiar la fórmula.
      }
    }
  }
}

/** Primera fila vacía debajo de los datos reales (columna A = Fecha Pago). */
function findNextDataRow_(sheet) {
  var last = sheet.getLastRow()
  if (last < 2) return 2
  // getRange(row, column, numRows, numColumns): filas 2..last → last-1 filas.
  var values = sheet.getRange(2, 1, last - 1, 1).getValues()
  var lastDataRow = 1
  for (var i = 0; i < values.length; i++) {
    var cell = values[i][0]
    if (cell instanceof Date) {
      lastDataRow = i + 2
      continue
    }
    if (String(cell == null ? '' : cell).trim() !== '') {
      lastDataRow = i + 2
    }
  }
  return lastDataRow + 1
}

function parseSheetNumber_(value) {
  if (typeof value === 'number') return value
  var s = String(value == null ? '' : value)
    .replace(/€/g, '')
    .replace(/%/g, '')
    .replace(/\s/g, '')
    .replace(/,/g, '')
    .trim()
  if (!s) return NaN
  var n = Number(s)
  return isFinite(n) ? n : NaN
}

function formatMoney_(n) {
  return (
    n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' €'
  )
}

function colIndex_(headers, name) {
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i] || '').trim() === name) return i
  }
  return -1
}

function upsertPosition_(sheet, pos) {
  var lastCol = Math.max(sheet.getLastColumn(), 1)
  var lastRow = Math.max(sheet.getLastRow(), 1)
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
  var keys = pos.keys || {}
  var tickerKey = keys.ticker || 'Ticker'
  var tickerCol = colIndex_(headers, tickerKey)
  if (tickerCol < 0) tickerCol = 0

  var foundRow = -1
  if (lastRow >= 2) {
    var tickers = sheet.getRange(2, tickerCol + 1, lastRow, tickerCol + 1).getValues()
    var want = String(pos.ticker || '')
      .trim()
      .toUpperCase()
    for (var r = 0; r < tickers.length; r++) {
      if (String(tickers[r][0] || '').trim().toUpperCase() === want) {
        foundRow = r + 2
        break
      }
    }
  }

  if (foundRow < 0) {
    if (pos.tipo === 'Venta') {
      throw new Error('No hay posición abierta para vender ' + pos.ticker)
    }
    appendFields_(sheet, pos.seed || {})
    return
  }

  var rowValues = sheet.getRange(foundRow, 1, foundRow, lastCol).getValues()[0]
  function getByHeader(name) {
    var idx = colIndex_(headers, name)
    return idx >= 0 ? rowValues[idx] : ''
  }
  function setByHeader(name, value) {
    var idx = colIndex_(headers, name)
    if (idx >= 0) rowValues[idx] = value
  }

  var qty = parseSheetNumber_(getByHeader(keys.cantidad || 'Cantidad'))
  if (!isFinite(qty)) qty = 0
  var costeDiv = parseSheetNumber_(
    getByHeader(keys.costeDivisa || 'Coste Total (Divisa Origen)'),
  )
  if (!isFinite(costeDiv)) costeDiv = 0
  var costeEur = keys.costeEur
    ? parseSheetNumber_(getByHeader(keys.costeEur))
    : NaN
  if (!isFinite(costeEur)) costeEur = 0

  var nextQty = qty + Number(pos.deltaCantidad || 0)
  if (nextQty < -1e-10) {
    throw new Error('Cantidad insuficiente para vender ' + pos.ticker)
  }
  if (Math.abs(nextQty) < 1e-10) nextQty = 0

  var nextCosteDiv
  var nextCosteEur
  if (pos.tipo === 'Compra') {
    nextCosteDiv = costeDiv + Number(pos.deltaCosteDivisa || 0)
    nextCosteEur = costeEur + Number(pos.deltaCosteEur || 0)
  } else if (qty > 0) {
    var ratio = nextQty / qty
    nextCosteDiv = costeDiv * ratio
    nextCosteEur = costeEur * ratio
  } else {
    nextCosteDiv = 0
    nextCosteEur = 0
  }

  var avg =
    nextQty > 0 ? nextCosteDiv / nextQty : Number(pos.precioUnitario || 0)

  setByHeader(keys.cantidad || 'Cantidad', nextQty)
  setByHeader(keys.precioMedio || 'Precio Medio Compra (Divisa)', avg)
  if (keys.costeDivisa) setByHeader(keys.costeDivisa, nextCosteDiv)
  if (keys.costeEur) setByHeader(keys.costeEur, formatMoney_(nextCosteEur))

  var precioActual = parseSheetNumber_(
    getByHeader(keys.precioActual || 'Precio Actual (Divisa Origen)'),
  )
  if (!isFinite(precioActual) || precioActual <= 0) {
    precioActual = Number(pos.precioUnitario || avg)
  }
  var valorDiv = nextQty * precioActual
  var fx = parseSheetNumber_(
    getByHeader(keys.tipoCambioEur || 'Tipo Cambio Actual EUR'),
  )
  if (!isFinite(fx) || fx <= 0) fx = 1
  var valorEur = valorDiv * fx
  var gain = valorEur - nextCosteEur
  var rent = nextCosteEur > 0 ? (gain / nextCosteEur) * 100 : 0

  if (keys.valorDivisa) setByHeader(keys.valorDivisa, valorDiv)
  if (keys.valorEur) setByHeader(keys.valorEur, formatMoney_(valorEur))
  if (keys.gananciaEur) setByHeader(keys.gananciaEur, formatMoney_(gain))
  if (keys.rentabilidad) {
    setByHeader(
      keys.rentabilidad,
      rent.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + '%',
    )
  }
  if (keys.notas && nextQty <= 0) {
    setByHeader(keys.notas, 'Posición cerrada')
  }

  sheet.getRange(foundRow, 1, 1, lastCol).setValues([rowValues])
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
