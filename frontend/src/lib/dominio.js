/**
 * dominio.js
 * Valores del dominio que viajan por la API y sus etiquetas en español.
 * Los mapas de iconos viven en cada componente: son presentación, no dominio.
 */

export const ROL = Object.freeze({
  CAJERO: 'CAJERO',
  ADMINISTRADOR: 'ADMINISTRADOR',
});

export const ESTADO_CAJON = Object.freeze({
  DISPONIBLE: 'DISPONIBLE',
  OCUPADO: 'OCUPADO',
  MANTENIMIENTO: 'MANTENIMIENTO',
});

export const CATEGORIA_CAJON = Object.freeze({
  AUTOMOVIL: 'AUTOMOVIL',
  MOTOCICLETA: 'MOTOCICLETA',
});

export const TIPO_VEHICULO = Object.freeze({
  AUTOMOVIL: 'AUTOMOVIL',
  SUV: 'SUV',
  MOTOCICLETA: 'MOTOCICLETA',
});

export const METODO_PAGO = Object.freeze({
  EFECTIVO: 'EFECTIVO',
  TARJETA: 'TARJETA',
});

export const ESTADO_ESTANCIA = Object.freeze({
  ACTIVA: 'ACTIVA',
  FINALIZADA: 'FINALIZADA',
});

export const ETIQUETA_TIPO = Object.freeze({
  AUTOMOVIL: 'Automóvil',
  SUV: 'SUV / Camioneta',
  MOTOCICLETA: 'Motocicleta',
});

export const ETIQUETA_METODO = Object.freeze({
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
});

export const ETIQUETA_CATEGORIA = Object.freeze({
  AUTOMOVIL: 'Automóvil',
  MOTOCICLETA: 'Motocicleta',
});

export const ETIQUETA_ROL = Object.freeze({
  CAJERO: 'Cajero',
  ADMINISTRADOR: 'Administrador',
});

/*
 * Formas de datos que devuelve la API, para quien lea los componentes:
 *
 * Usuario   { id, nombre, usuario, rol: 'CAJERO'|'ADMINISTRADOR', activo, creadoEn }
 * Sesion    { usuario: Usuario, iniciadaEn }
 * Descuento { id, nombre, porcentaje, activo, creadoEn }
 * Tarifas   { tarifaBaseHora, cuotaFraccion15, tarifaNocturnaFija, inicioDiurno,
 *             finDiurno, actualizadoEn, descuentos: Descuento[] }
 * Cajon     { id, pisoId, codigo, categoria, estado, estanciaActivaId }
 * Piso      { id, nombre, cajones: Cajon[], resumen: { total, disponibles, ocupados, mantenimiento } }
 * ReporteDia{
 *   fecha, generadoEn,
 *   ingresos:   { total, pagos, ticketPromedio, porMetodo: { EFECTIVO, TARJETA } },
 *   ocupacion:  { hayDatos, porcentaje, cajonesTotales, minutosOcupados, minutosDisponibles },
 *   estancias:  Array<{ id, placa, codigoCajon, tipoVehiculo, fechaEntrada, fechaSalida,
 *                       minutos, estado, monto, metodoPago, folioPago }>
 * }
 */

export const TIPO_PLAN = Object.freeze({
  MENSUAL:     'MENSUAL',
  TRIMESTRAL:  'TRIMESTRAL',
  ANUAL:       'ANUAL',
});

export const ETIQUETA_PLAN = Object.freeze({
  MENSUAL:    'Mensual',
  TRIMESTRAL: 'Trimestral',
  ANUAL:      'Anual',
});

/** Catálogo demo para el simulador OCR (RF-04). */
export const PLACAS_DEMO_OCR = Object.freeze([
  { placa: 'ABC123',  tipoVehiculo: 'AUTOMOVIL',  descripcion: 'Sedán blanco' },
  { placa: 'XYZ789',  tipoVehiculo: 'MOTOCICLETA', descripcion: 'Moto roja' },
  { placa: 'SUV001',  tipoVehiculo: 'SUV',         descripcion: 'Camioneta negra' },
  { placa: 'RV001',   tipoVehiculo: 'AUTOMOVIL',   descripcion: 'Abonado – Roberto Vega' },
  { placa: 'ET200',   tipoVehiculo: 'AUTOMOVIL',   descripcion: 'Abonada – Elena Torres' },
  { placa: 'TEST99',  tipoVehiculo: 'AUTOMOVIL',   descripcion: 'Vehículo de prueba' },
]);
