/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  GOOGLE SHEETS → APP  ·  reglas de enlace (edita esto)         ║
 * ║  Cuando renombres columnas o pestañas, cambia solo este archivo.║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * Hoja actual (gid 0) cabeceras:
 * Date Paid | Amount (EUR) | Original Amount | Currency | Merchant |
 * Category | Subcategory | Payment Method | Spread Over Time? |
 * Start Date | End Date | Days Rule
 */

export const SHEETS_CONFIG = {
  spreadsheetId: '1mQevyH4e1uiV5KNk5qzGFZTZ9T5DOcKrdNsEmiP0XmI',

  /** Enlace directo a la hoja (botón “Abrir Sheets” en la app). */
  spreadsheetUrl:
    'https://docs.google.com/spreadsheets/d/1mQevyH4e1uiV5KNk5qzGFZTZ9T5DOcKrdNsEmiP0XmI/edit',

  refreshOnOpen: true,
  /** 0 = solo al abrir / volver a primer plano (iPhone). */
  refreshIntervalMs: 60_000,

  /**
   * Escritura: URL de la Apps Script web app (.../exec).
   * También se puede pegar en Ajustes (localStorage gana sobre esto).
   * Ver scripts/sheets-append.gs
   */
  appendWebAppUrl: '',
  /** Debe coincidir con APPEND_TOKEN en el Apps Script. */
  appendToken: '',

  /** Pestaña de transacciones (cash + prorrateo). */
  movimientos: {
    gid: 0,

    /**
     * Cabeceras exactas de la hoja → campos de la app.
     * Cambia el string de la DERECHA si renombras la columna.
     */
    columns: {
      datePaid: 'Date Paid',
      /** Importe ya convertido a euros (con símbolo € en la celda). */
      amount: 'Amount (EUR)',
      originalAmount: 'Original Amount',
      currency: 'Currency',
      merchant: 'Merchant',
      /** Grupo: Personal, Work, My Girlfriend, Friend Group… */
      category: 'Category',
      /** Detalle: Housing, Groceries, Transport, Lunch… */
      subcategory: 'Subcategory',
      paymentMethod: 'Payment Method',
      spreadOverTime: 'Spread Over Time?',
      startDate: 'Start Date',
      endDate: 'End Date',
      daysRule: 'Days Rule',
    },

    spreadYesValues: ['Yes', 'Sí', 'Si', 'Y', 'TRUE', 'True', '1'],

    daysRules: {
      allDays: ['All Days', 'Todos los días', 'All', 'Every Day'],
      weekdaysOnly: ['Weekdays Only', 'Weekdays', 'Laborables', 'L-V'],
    },

    defaultTipo: 'gasto' as 'gasto' | 'ingreso',

    /**
     * Mapa para ICONOS / categoría interna de la app.
     * Prioridad: Subcategory → Category → fallback.
     */
    categoryMap: {
      // Subcategories
      Housing: 'vivienda',
      Utilities: 'vivienda',
      Groceries: 'comida',
      Dinner: 'comida',
      Lunch: 'comida',
      Breakfast: 'comida',
      Coffee: 'bebida',
      Beers: 'bebida',
      Pizzas: 'comida',
      Takeaway: 'comida',
      Transport: 'transporte',
      Entertainment: 'ocio',
      Health: 'salud',
      Shopping: 'otros',
      Travel: 'otros',
      Other: 'otros',
      // Spanish / sheet lists
      Comida: 'comida',
      Cena: 'comida',
      Café: 'bebida',
      Desayuno: 'comida',
      Birras: 'bebida',
      Super: 'comida',
      Alquiler: 'vivienda',
      'Facturas de la casa': 'vivienda',
      Cine: 'ocio',
      Transporte: 'transporte',
      // Groups (si no hay subcategory)
      Personal: 'otros',
      Work: 'transporte',
      'My Girlfriend': 'comida',
      'My Friend Group A': 'ocio',
      'My Friend Group B': 'ocio',
    } as Record<string, string>,

    fallbackCategory: 'otros',
  },

  /**
   * Hoja aparte: seguimiento de patrimonio (posiciones + historial).
   * https://docs.google.com/spreadsheets/d/1oa4b3TcJEiLgHUS3rEp-pyGy8P5QnQ3CebBwNJ7TQM8
   */
  patrimonio: {
    spreadsheetId: '1oa4b3TcJEiLgHUS3rEp-pyGy8P5QnQ3CebBwNJ7TQM8',
    posiciones: {
      gid: 1,
      columns: {
        ticker: 'Ticker',
        cantidad: 'Cantidad',
        valorEur: 'Valor Actual (EUR)',
      },
    },
    historial: {
      gid: 276200826,
      columns: {
        fecha: 'Fecha',
        hora: 'Hora',
        tipo: 'Tipo',
        ticker: 'Ticker',
        cantidad: 'Cantidad',
        importeEur: 'Importe Total (EUR)',
      },
    },
    cripto: {
      gid: 2,
      columns: {
        ticker: 'Ticker',
        cantidad: 'Cantidad',
        valorEur: 'Valor Actual (EUR)',
      },
    },
    efectivo: {
      gid: 3,
      columns: {
        valorEur: 'Valor Actual (EUR)',
      },
    },
  },
} as const

export type SheetsConfig = typeof SHEETS_CONFIG
