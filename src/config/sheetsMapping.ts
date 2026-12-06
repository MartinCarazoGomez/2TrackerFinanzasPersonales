/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  GOOGLE SHEETS → APP  ·  reglas de enlace (edita esto)         ║
 * ║  Cuando renombres columnas o pestañas, cambia solo este archivo.║
 * ╚══════════════════════════════════════════════════════════════════╝
 */

export const SHEETS_CONFIG = {
  spreadsheetId: '1mQevyH4e1uiV5KNk5qzGFZTZ9T5DOcKrdNsEmiP0XmI',

  refreshOnOpen: true,
  /** 0 = solo al abrir / volver a primer plano (iPhone). */
  refreshIntervalMs: 60_000,

  /** Pestaña de transacciones (cash + prorrateo). */
  movimientos: {
    gid: 0,

    /**
     * Cabeceras exactas de la hoja → campos de la app.
     * Cambia el string de la DERECHA si renombras la columna.
     */
    columns: {
      datePaid: 'Date Paid',
      amount: 'Amount',
      currency: 'Currency',
      merchant: 'Merchant',
      category: 'Category',
      paymentMethod: 'Payment Method',
      spreadOverTime: 'Spread Over Time?',
      startDate: 'Start Date',
      endDate: 'End Date',
      daysRule: 'Days Rule',
    },

    /** Valores de "Spread Over Time?" que activan prorrateo → Devengados. */
    spreadYesValues: ['Yes', 'Sí', 'Si', 'Y', 'TRUE', 'True', '1'],

    /** Valores de "Days Rule". */
    daysRules: {
      allDays: ['All Days', 'Todos los días', 'All', 'Every Day'],
      weekdaysOnly: ['Weekdays Only', 'Weekdays', 'Laborables', 'L-V'],
    },

    defaultTipo: 'gasto' as 'gasto' | 'ingreso',

    categoryMap: {
      Housing: 'vivienda',
      Groceries: 'comida',
      Dining: 'comida',
      Transport: 'transporte',
      Utilities: 'vivienda',
      Health: 'salud',
      Entertainment: 'ocio',
      Shopping: 'otros',
      Travel: 'otros',
      Other: 'otros',
      Vivienda: 'vivienda',
      Comida: 'comida',
      Bebida: 'bebida',
      Transporte: 'transporte',
      Salud: 'salud',
      Ocio: 'ocio',
      Otros: 'otros',
    } as Record<string, string>,

    fallbackCategory: 'otros',
  },
} as const

export type SheetsConfig = typeof SHEETS_CONFIG
