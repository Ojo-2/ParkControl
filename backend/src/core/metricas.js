/**
 * metricas.js
 * Cálculos puros para el reporte diario: ventana del día, ingresos cobrados,
 * ocupación promedio e historial de estancias.
 *
 * No importa Express, base de datos ni ninguna librería externa: recibe los
 * arreglos tal como los entrega la capa de datos y devuelve números ya listos
 * para serializar. Aquí vive el único criterio de límites de día del backend.
 */

import { calcularTiempoTranscurrido } from './reglasNegocio.js';

const MS_MINUTO = 60_000;

function redondear(valor) {
  return Math.round(valor * 100) / 100;
}

/**
 * Indica si el texto tiene la forma YYYY-MM-DD y representa un día real.
 * @param {string} valor
 * @returns {boolean}
 */
export function esFechaISOValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;

  const [anio, mes, dia] = valor.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);

  return (
    fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia
  );
}

/**
 * Medianoche local del día indicado. Acepta 'YYYY-MM-DD', Date o cualquier
 * valor que Date sepa interpretar.
 * @param {string|Date} valor
 * @returns {Date}
 */
export function inicioDelDia(valor) {
  if (esFechaISOValida(valor)) {
    const [anio, mes, dia] = valor.split('-').map(Number);
    return new Date(anio, mes - 1, dia, 0, 0, 0, 0);
  }

  const fecha = valor instanceof Date ? new Date(valor) : new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    throw new Error('Fecha inválida');
  }

  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), 0, 0, 0, 0);
}

/**
 * Ventana inclusiva del día: 00:00:00.000 a 23:59:59.999 en hora local.
 * @param {string|Date} valor
 * @returns {{ desde: Date, hasta: Date }}
 */
export function limitesDelDia(valor) {
  const desde = inicioDelDia(valor);
  const hasta = new Date(desde);
  hasta.setHours(23, 59, 59, 999);
  return { desde, hasta };
}

/**
 * Minutos de una estancia que caen dentro de la ventana indicada.
 * Una estancia activa (sin salida) se cuenta hasta el final de la ventana.
 *
 * @param {string|null} entrada
 * @param {string|null} salida
 * @param {Date} desde
 * @param {Date} hasta
 * @returns {number} Minutos enteros, redondeados hacia arriba.
 */
export function minutosSolapados(entrada, salida, desde, hasta) {
  const inicioMs = new Date(entrada).getTime();
  if (Number.isNaN(inicioMs)) return 0;

  const finMsBruto = salida ? new Date(salida).getTime() : hasta.getTime();
  if (Number.isNaN(finMsBruto)) return 0;

  const desdeMs = Math.max(inicioMs, desde.getTime());
  const hastaMs = Math.min(finMsBruto, hasta.getTime());

  if (hastaMs <= desdeMs) return 0;
  return Math.ceil((hastaMs - desdeMs) / MS_MINUTO);
}

/**
 * Totales cobrados dentro de la ventana, separados por método de pago.
 *
 * @param {Array<object>} pagos
 * @param {Date} desde
 * @param {Date} hasta
 * @returns {{
 *   total: number,
 *   pagos: number,
 *   ticketPromedio: number,
 *   porMetodo: Record<string, { total: number, pagos: number }>
 * }}
 */
export function resumirIngresos(pagos, desde, hasta) {
  const porMetodo = {
    EFECTIVO: { total: 0, pagos: 0 },
    TARJETA: { total: 0, pagos: 0 },
  };

  let total = 0;
  let cantidad = 0;

  for (const pago of pagos ?? []) {
    const fecha = new Date(pago.creadoEn ?? pago.fechaSalida);
    if (Number.isNaN(fecha.getTime())) continue;
    if (fecha < desde || fecha > hasta) continue;

    const monto = Number(pago.cobro?.montoTotal ?? 0);
    if (!Number.isFinite(monto)) continue;

    const metodo = pago.detallesPago?.metodoPago === 'TARJETA' ? 'TARJETA' : 'EFECTIVO';

    total += monto;
    cantidad += 1;
    porMetodo[metodo].total += monto;
    porMetodo[metodo].pagos += 1;
  }

  return {
    total: redondear(total),
    pagos: cantidad,
    ticketPromedio: cantidad > 0 ? redondear(total / cantidad) : 0,
    porMetodo: Object.fromEntries(
      Object.entries(porMetodo).map(([metodo, datos]) => [
        metodo,
        { total: redondear(datos.total), pagos: datos.pagos },
      ]),
    ),
  };
}

/**
 * Resume los cobros de suscripciones dentro de una ventana de tiempo.
 * El cobro se registra cuando se crea la suscripción (creadoEn), con el
 * monto y método capturados en el alta.
 *
 * @param {Array<object>} suscripciones
 * @param {Date} desde
 * @param {Date} hasta
 * @returns {{
 *   total: number,
 *   ventas: number,
 *   porMetodo: Record<string, { total: number, ventas: number }>
 * }}
 */
export function resumirSuscripciones(suscripciones, desde, hasta) {
  const porMetodo = {
    EFECTIVO: { total: 0, ventas: 0 },
    TARJETA:  { total: 0, ventas: 0 },
  };

  let total = 0;
  let ventas = 0;

  for (const sub of suscripciones ?? []) {
    const monto = Number(sub.montoPagado);
    if (sub.montoPagado == null || !Number.isFinite(monto)) continue;

    const fecha = new Date(sub.creadoEn ?? sub.fechaInicio);
    if (Number.isNaN(fecha.getTime())) continue;
    if (fecha < desde || fecha > hasta) continue;

    const metodo = sub.metodoCobro === 'TARJETA' ? 'TARJETA' : 'EFECTIVO';

    total += monto;
    ventas += 1;
    porMetodo[metodo].total += monto;
    porMetodo[metodo].ventas += 1;
  }

  return {
    total: redondear(total),
    ventas,
    porMetodo: Object.fromEntries(
      Object.entries(porMetodo).map(([metodo, datos]) => [
        metodo,
        { total: redondear(datos.total), ventas: datos.ventas },
      ]),
    ),
  };
}

/**
 * Ocupación promedio del día: minutos-cajón usados entre minutos-cajón
 * transcurridos. Un día futuro no tiene datos (no es 0 %), porque el
 * denominador sería cero.
 *
 * @param {Array<object>} estancias
 * @param {number} cajonesTotales
 * @param {Date} desde
 * @param {Date} hasta
 * @param {Date} [ahora]
 * @returns {{
 *   hayDatos: boolean,
 *   porcentaje: number|null,
 *   cajonesTotales: number,
 *   minutosOcupados: number,
 *   minutosDisponibles: number
 * }}
 */
export function calcularOcupacion(estancias, cajonesTotales, desde, hasta, ahora = new Date()) {
  const total = Number(cajonesTotales) || 0;
  const inicioMs = desde.getTime();
  const finVentanaMs = Math.min(new Date(ahora).getTime(), hasta.getTime());

  const sinDatos = {
    hayDatos: false,
    porcentaje: null,
    cajonesTotales: total,
    minutosOcupados: 0,
    minutosDisponibles: 0,
  };

  if (total <= 0 || finVentanaMs <= inicioMs) return sinDatos;

  const minutosDisponibles = total * Math.round((finVentanaMs - inicioMs) / MS_MINUTO);
  if (minutosDisponibles <= 0) return sinDatos;

  const finVentana = new Date(finVentanaMs);
  let minutosOcupados = 0;

  for (const estancia of estancias ?? []) {
    minutosOcupados += minutosSolapados(
      estancia.fechaEntrada,
      estancia.fechaSalida,
      desde,
      finVentana,
    );
  }

  const porcentaje = Math.min(100, (minutosOcupados / minutosDisponibles) * 100);

  return {
    hayDatos: true,
    porcentaje: Math.round(porcentaje * 10) / 10,
    cajonesTotales: total,
    minutosOcupados,
    minutosDisponibles,
  };
}

/**
 * Une estancias y pagos en las filas planas que consume la tabla del reporte.
 * La estancia activa viaja sin monto ni duración final.
 *
 * @param {Array<object>} estancias
 * @param {Array<object>} pagos
 * @returns {Array<object>}
 */
export function construirHistorial(estancias, pagos) {
  const pagoPorId = new Map((pagos ?? []).map((pago) => [pago.id, pago]));
  const pagoPorEstancia = new Map(
    (pagos ?? []).filter((pago) => pago.estanciaId).map((pago) => [pago.estanciaId, pago]),
  );

  return (estancias ?? [])
    .map((estancia) => {
      const pago = pagoPorId.get(estancia.pagoId) ?? pagoPorEstancia.get(estancia.id) ?? null;
      const cerrada = estancia.estado === 'FINALIZADA' && Boolean(estancia.fechaSalida);

      return {
        id: estancia.id,
        placa: estancia.placa,
        codigoCajon: estancia.codigoCajon,
        tipoVehiculo: estancia.tipoVehiculo,
        fechaEntrada: estancia.fechaEntrada,
        fechaSalida: estancia.fechaSalida ?? null,
        minutos: cerrada
          ? calcularTiempoTranscurrido(estancia.fechaEntrada, estancia.fechaSalida)
          : null,
        estado: estancia.estado,
        monto: pago?.cobro?.montoTotal ?? null,
        metodoPago: pago?.detallesPago?.metodoPago ?? null,
        folioPago: pago?.id ?? null,
      };
    })
    .sort((a, b) => new Date(b.fechaEntrada) - new Date(a.fechaEntrada));
}
