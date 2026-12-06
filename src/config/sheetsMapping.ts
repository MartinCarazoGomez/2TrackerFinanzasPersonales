/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  GOOGLE SHEETS → APP  ·  reglas de enlace (edita esto)         ║
 * ║  Cuando renombres columnas o pestañas, cambia solo este archivo.║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * Tip: los nombres de columna deben coincidir EXACTAMENTE con la
 * cabecera de la hoja (mayúsculas/espacios/€ incluidos).
 */

export const SHEETS_CONFIG = {
  /** ID del spreadsheet (está en la URL de Google Sheets). */
  spreadsheetId: '1mQevyH4e1uiV5KNk5qzGFZTZ9T5DOcKrdNsEmiP0XmI',

  /**
   * Al abrir la app / volver desde segundo plano (iPhone) se vuelve a
   * pedir la hoja. Pon `false` para desactivar.
   */
  refreshOnOpen: true,

  /**
   * Mientras la app está abierta, re-sincroniza cada N ms.
   * `0` = solo al abrir / al volver a primer plano.
   */
  refreshIntervalMs: 60_000,

  /** Pestaña de movimientos (gastos / ingresos). */
  movimientos: {
    /** gid de la pestaña (mira la URL: …#gid=0). */
    gid: 0,

    /**
     * Cabeceras de la hoja → campos de la app.
     * Cambia el string de la DERECHA si renombras la columna en Sheets.
     */
    columns: {
      date: 'Date',
      merchant: 'Merchant',
      category: 'Category',
      description: 'Description',
      paymentMethod: 'Payment Method',
      /** Fixed / Variable (o Ingreso / Gasto si lo usas así). */
      type: 'Type',
      amount: 'Amount (€)',
    },

    /**
     * Si la fila no trae tipo ingreso/gasto claro, usa este valor.
     * Tu hoja actual es de gastos → 'gasto'.
     */
    defaultTipo: 'gasto' as 'gasto' | 'ingreso',

    /**
     * Valores de la columna `type` que marcan un INGRESO.
     * (Si más adelante añades ingresos en la misma pestaña.)
     */
    ingresoTypeValues: ['Income', 'Ingreso', 'Salary', 'Salario'],

    /**
     * Valores de la columna `type` que marcan un GASTO.
     * "Fixed" / "Variable" de tu hoja cuentan como gasto.
     */
    gastoTypeValues: ['Expense', 'Gasto', 'Fixed', 'Variable', 'Fijo'],

    /**
     * Texto de categoría en Sheets → id interno de la app.
     * Añade o cambia filas cuando inventes categorías nuevas.
     */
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
      // Español (por si cambias la hoja)
      Vivienda: 'vivienda',
      Comida: 'comida',
      Bebida: 'bebida',
      Transporte: 'transporte',
      Salud: 'salud',
      Ocio: 'ocio',
      Otros: 'otros',
    } as Record<string, string>,

    /** Categoría interna si no hay match en categoryMap. */
    fallbackCategory: 'otros',
  },

  /**
   * Portfolio / inversiones — descomenta y rellena cuando tengas pestaña.
   *
   * portfolio: {
   *   gid: 4,
   *   columns: {
   *     symbol: 'Symbol',
   *     name: 'Name',
   *     tipo: 'Type',
   *     cantidad: 'Units',
   *     precioMedio: 'Avg Price',
   *     moneda: 'Currency',
   *   },
   * },
   */
} as const

export type SheetsConfig = typeof SHEETS_CONFIG
