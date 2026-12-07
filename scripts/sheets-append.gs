/**
 * Tracker Finanzas Personales — añadir fila a la hoja desde la app.
 *
 * INSTALACIÓN (una vez, ~2 min):
 * 1. Abre tu Google Sheet.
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
 */

var APPEND_TOKEN = 'cambia-este-token'

function doGet() {
  return json_({ ok: true, service: 'tracker-finanzas-append' })
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents)
    if (!data || data.token !== APPEND_TOKEN) {
      return json_({ ok: false, error: 'unauthorized' })
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet()
    var sheet = ss.getSheets()[0]
    var lastCol = Math.max(sheet.getLastColumn(), 1)
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    var fields = data.fields || {}

    var row = headers.map(function (header) {
      var key = String(header || '').trim()
      if (!key) return ''
      if (Object.prototype.hasOwnProperty.call(fields, key)) {
        return fields[key]
      }
      return ''
    })

    sheet.appendRow(row)
    return json_({ ok: true })
  } catch (err) {
    return json_({ ok: false, error: String(err) })
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
