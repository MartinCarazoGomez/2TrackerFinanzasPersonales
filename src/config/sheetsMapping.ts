/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  GOOGLE SHEETS → APP  ·  reglas de enlace (edita esto)         ║
 * ║  Cuando renombres columnas o pestañas, cambia solo este archivo.║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * Hoja actual (gid 0) cabeceras:
 * Fecha Pago | Fecha Devengo | Importe Original | Importe (EUR) | Moneda |
 * Comercio - Deudor | Persona / Situación | Qué | Detalle | Descripción |
 * Método de Pago | Transferencia De | Transferencia Hasta |
 * ¿Repartir en el tiempo? | Fecha Inicio | Fecha Fin | Regla de Días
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
      datePaid: 'Fecha Pago',
      dateAccrual: 'Fecha Devengo',
      originalAmount: 'Importe Original',
      /** Importe ya convertido a euros. */
      amount: 'Importe (EUR)',
      currency: 'Moneda',
      merchant: 'Comercio - Deudor',
      description: 'Descripción',
      /** Persona / contexto: María, Yo mismo, Rodri + Alberto… */
      category: 'Persona / Situación',
      /** Tipo de gasto: Supermercado, Deporte, Alimento… */
      subcategory: 'Qué',
      detail: 'Detalle',
      paymentMethod: 'Método de Pago',
      transferFrom: 'Transferencia De',
      transferTo: 'Transferencia Hasta',
      spreadOverTime: '¿Repartir en el tiempo?',
      startDate: 'Fecha Inicio',
      endDate: 'Fecha Fin',
      daysRule: 'Regla de Días',
    },

    spreadYesValues: ['Yes', 'Sí', 'Si', 'Y', 'TRUE', 'True', '1'],

    daysRules: {
      allDays: [
        'All Days',
        'Todos los días',
        'All',
        'Every Day',
      ],
      weekdaysOnly: [
        'Weekdays Only',
        'Weekdays',
        'Laborables',
        'Solo laborables',
        'L-V',
      ],
    },

    /**
     * Mapa para ICONOS / categoría interna de la app.
     * Prioridad: Qué (subcategory) → Detalle → Persona → fallback.
     */
    categoryMap: {
      // Qué
      Housing: 'vivienda',
      Utilities: 'vivienda',
      Groceries: 'comida',
      Supermercado: 'comida',
      Alimento: 'comida',
      Dinner: 'comida',
      Lunch: 'comida',
      Breakfast: 'comida',
      Coffee: 'bebida',
      'Café / Tomar algo': 'bebida',
      Beers: 'bebida',
      Pizzas: 'comida',
      Takeaway: 'comida',
      Transport: 'transporte',
      Transporte: 'transporte',
      Entertainment: 'ocio',
      Deporte: 'ocio',
      Health: 'salud',
      Shopping: 'otros',
      Travel: 'otros',
      Viajes: 'otros',
      Suscripciones: 'otros',
      Other: 'otros',
      // Detalle
      Comida: 'comida',
      Cena: 'comida',
      Café: 'bebida',
      Desayuno: 'comida',
      Birras: 'bebida',
      Cervezas: 'bebida',
      Super: 'comida',
      Compra: 'comida',
      TooGoodToGo: 'comida',
      Alquiler: 'vivienda',
      'Facturas de la casa': 'vivienda',
      Cine: 'ocio',
      'Padel reserva': 'ocio',
      Vuelos: 'otros',
      ChatGPT: 'otros',
      // Personas / grupos
      Personal: 'otros',
      Work: 'transporte',
      María: 'comida',
      'Yo mismo': 'otros',
      'Rodri + Alberto': 'ocio',
      Singapur: 'otros',
      Deudas: 'otros',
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
        nombre: 'Nombre',
        divisa: 'Divisa',
        cantidad: 'Cantidad',
        precioMedio: 'Precio Medio Compra (Divisa)',
        precioActual: 'Precio Actual (Divisa Origen)',
        costeEur: 'Coste Total (EUR)',
        gananciaEur: 'Ganancia/Pérdida (EUR)',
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
        nombre: 'Nombre',
        divisa: 'Divisa',
        cantidad: 'Cantidad',
        precioMedio: 'Precio Medio Compra',
        precioActual: 'Precio Actual',
        gananciaEur: 'Ganancia/Pérdida (EUR)',
        valorEur: 'Valor Actual (EUR)',
      },
    },
    efectivo: {
      gid: 3,
      columns: {
        cuenta: 'Cuenta / Banco',
        divisa: 'Divisa',
        saldo: 'Saldo',
        valorEur: 'Valor Actual (EUR)',
      },
    },
  },
} as const

export type SheetsConfig = typeof SHEETS_CONFIG
