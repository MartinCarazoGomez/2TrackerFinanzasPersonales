/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  GOOGLE SHEETS → APP  ·  reglas de enlace (edita esto)         ║
 * ║  Cuando renombres columnas o pestañas, cambia solo este archivo.║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * Hoja actual (gid 0) cabeceras:
 * A Fecha Pago | B Hora Registro | C Fecha Devengo | D Tipo de operación |
 * E Importe Original | F Importe (EUR) (fórmula) | G Moneda |
 * H Comercio - Deudor | I Persona / Situación | J Qué | K Detalle |
 * L Descripción | M Método de Pago | N Transferencia De | O Transferencia Hasta |
 * P ¿Repartir en el tiempo? | Q Fecha Inicio | R Fecha Fin | S Regla de Días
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
      /** Hora local del envío, HH:MM:SS. No se pide en el formulario. */
      horaRegistro: 'Hora Registro',
      dateAccrual: 'Fecha Devengo',
      /** D: Gasto | Ingreso | Transferencia | Deuda */
      tipoOperacion: 'Tipo de operación',
      originalAmount: 'Importe Original',
      /**
       * Importe en EUR (columna F): fórmula en Sheets a partir de
       * Importe Original (E) + Moneda (G). La app NO escribe esta columna.
       */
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
      // Qué (cabecera de la hoja)
      Alimento: 'alimento',
      'Café / Tomar algo': 'cafe',
      Supermercado: 'supermercado',
      Transporte: 'transporte',
      Transport: 'transporte',
      Moto: 'moto',
      Deporte: 'deporte',
      Ingresos: 'ingresos',
      'Venta Acciones': 'venta_acciones',
      'Compra Acciones': 'compra_acciones',
      Regalo: 'regalo',
      Casa: 'casa',
      Housing: 'casa',
      Utilities: 'casa',
      Ocio: 'ocio',
      Entertainment: 'ocio',
      Viajes: 'viajes',
      Travel: 'viajes',
      Suscripciones: 'suscripciones',
      Otro: 'otro',
      Other: 'otro',
      Transferencia: 'otro',
      Online: 'otro',
      // Detalle → Qué aproximado
      Desayuno: 'alimento',
      Comida: 'alimento',
      Cena: 'alimento',
      Pizzas: 'alimento',
      Takeaway: 'alimento',
      Café: 'cafe',
      Coffee: 'cafe',
      Cervezas: 'cafe',
      Birras: 'cafe',
      Copas: 'cafe',
      Tapas: 'cafe',
      Compra: 'supermercado',
      TooGoodToGo: 'supermercado',
      Caprichos: 'supermercado',
      Hogar: 'supermercado',
      Super: 'supermercado',
      'Gasolina - particular': 'transporte',
      'Transporte público': 'transporte',
      'Taxi / Uber': 'transporte',
      Parking: 'transporte',
      'Gasolina - Moto': 'moto',
      'Reparaciones - Moto': 'moto',
      'Accesorios Moto': 'moto',
      'Ropa Moto': 'moto',
      'Cuota Gym': 'deporte',
      'Ropa deporte': 'deporte',
      'Padel reserva': 'deporte',
      'Padel Bolas': 'deporte',
      Salario: 'ingresos',
      'Regalos/Donaciones': 'ingresos',
      Otros: 'ingresos',
      Trade: 'venta_acciones',
      Coinbase: 'venta_acciones',
      Navidad: 'regalo',
      Cumpleaños: 'regalo',
      Santo: 'regalo',
      'Sin motivo': 'regalo',
      Alquiler: 'casa',
      'Facturas de la casa': 'casa',
      Cine: 'ocio',
      Vuelos: 'viajes',
      ChatGPT: 'suscripciones',
      // Personas / grupos (fallback débil)
      Personal: 'otro',
      Work: 'transporte',
      María: 'supermercado',
      'Yo mismo': 'otro',
      'Rodri + Alberto': 'deporte',
      Singapur: 'viajes',
      Deudas: 'otro',
    } as Record<string, string>,

    fallbackCategory: 'otro',
  },

  /**
   * Pestaña Listas (misma hoja Gastos Martin) — fuente de opciones del wizard.
   * A Tipo de operación | B Persona / Situación | C Método de Pago | D Moneda |
   * E Tipo de Cambio a EUR | F ¿Repartir…? | G Regla de Días |
   * H Qué (Únicos) | I Qué (Editable) | J Detalle | K Bancos
   */
  listas: {
    gid: 3,
    sheetName: 'Listas',
    columns: {
      tipoOperacion: 'Tipo de operación',
      persona: 'Persona / Situación',
      metodoPago: 'Método de Pago',
      moneda: 'Moneda',
      tipoCambioEur: 'Tipo de Cambio a EUR',
      repartir: '¿Repartir en el tiempo?',
      reglaDias: 'Regla de Días',
      queUnicos: 'Qué (Únicos)',
      queEditable: 'Qué (Editable)',
      detalle: 'Detalle',
      bancos: 'Bancos',
    },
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
        mercado: 'Mercado',
        broker: 'Broker',
        divisa: 'Divisa',
        cantidad: 'Cantidad',
        precioMedio: 'Precio Medio Compra (Divisa)',
        precioActual: 'Precio Actual (Divisa Origen)',
        costeDivisa: 'Coste Total (Divisa Origen)',
        costeEur: 'Coste Total (EUR)',
        valorDivisa: 'Valor Actual (Divisa Origen)',
        tipoCambioEur: 'Tipo Cambio Actual EUR',
        gananciaEur: 'Ganancia/Pérdida (EUR)',
        valorEur: 'Valor Actual (EUR)',
        rentabilidad: 'Rentabilidad (%)',
        notas: 'Notas',
      },
    },
    historial: {
      gid: 276200826,
      columns: {
        fecha: 'Fecha',
        hora: 'Hora',
        tipo: 'Tipo',
        ticker: 'Ticker',
        nombre: 'Nombre',
        mercado: 'Mercado',
        broker: 'Broker',
        divisa: 'Divisa',
        cantidad: 'Cantidad',
        precioUnitario: 'Precio Unitario (Divisa)',
        importeDivisa: 'Importe Total (Divisa)',
        tipoCambioEur: 'Tipo Cambio EUR (Histórico)',
        importeEur: 'Importe Total (EUR)',
        notas: 'Notas',
      },
    },
    cripto: {
      gid: 2,
      columns: {
        ticker: 'Ticker',
        nombre: 'Nombre',
        plataforma: 'Plataforma',
        divisa: 'Divisa',
        cantidad: 'Cantidad',
        precioMedio: 'Precio Medio Compra',
        precioActual: 'Precio Actual',
        costeDivisa: 'Coste Total (Divisa)',
        valorDivisa: 'Valor Actual (Divisa)',
        tipoCambioEur: 'Tipo Cambio EUR',
        gananciaEur: 'Ganancia/Pérdida (EUR)',
        valorEur: 'Valor Actual (EUR)',
        fechaCompra: 'Fecha de Compra',
        notas: 'Notas',
      },
    },
    efectivo: {
      gid: 3,
      columns: {
        cuenta: 'Cuenta / Banco',
        tipo: 'Tipo',
        divisa: 'Divisa',
        /** Cabecera real de la pestaña Cash. */
        saldo: 'Saldo Actual',
        valorEur: 'Valor Actual (EUR)',
        saldoInicial: 'Saldo Inicial',
        tipoCambioEur: 'Tipo Cambio EUR',
        notas: 'Notas',
      },
    },
  },
} as const

export type SheetsConfig = typeof SHEETS_CONFIG
