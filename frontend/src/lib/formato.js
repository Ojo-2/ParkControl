/**
 * Formato de montos, fechas y duraciones.
 * Los montos usan Intl con es-MX para conservar el formato "$30.00".
 */
const formatoMoneda = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatoFecha = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const formatoHora = new Intl.DateTimeFormat('es-MX', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const formatoFechaLarga = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const formatoNumero = new Intl.NumberFormat('es-MX');

function aFecha(valor) {
  const fecha = valor instanceof Date ? valor : new Date(valor ?? Date.now());
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** "$30.00" — el código de moneda se muestra aparte en la interfaz. */
export function moneda(valor) {
  const numero = Number(valor);
  return formatoMoneda.format(Number.isFinite(numero) ? numero : 0);
}

/** "18/11/2026 6:32 p.m." */
export function fechaHora(valor) {
  const fecha = aFecha(valor);
  if (!fecha) return '—';
  return `${formatoFecha.format(fecha)} ${formatoHora.format(fecha)}`;
}

/** "7:26 p.m." */
export function horaCorta(valor) {
  const fecha = aFecha(valor);
  if (!fecha) return '—';
  return formatoHora.format(fecha);
}

/** "54 min", "1 h", "1 h 20 min" */
export function duracion(minutos) {
  const total = Number(minutos);
  if (!Number.isFinite(total) || total < 0) return '—';
  const horas = Math.floor(total / 60);
  const resto = Math.round(total % 60);
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/** Factor de tarifa sin decimales innecesarios: 1, 0.6, 1.3 */
export function factor(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '1';
  return Number.isInteger(numero) ? String(numero) : String(numero);
}

/** Texto de conteo: "3 disponibles" / "1 disponible" */
export function conteo(cantidad, singular, plural) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

/** "21/11/2026" */
export function fechaCorta(valor) {
  const fecha = aFecha(valor);
  if (!fecha) return '—';
  return formatoFecha.format(fecha);
}

/** "viernes, 21 de noviembre de 2026" */
export function fechaLarga(valor) {
  const fecha = aFecha(valor);
  if (!fecha) return '—';
  return formatoFechaLarga.format(fecha);
}

/** "1,234" — para conteos, nunca para dinero. */
export function numero(valor) {
  const cantidad = Number(valor);
  return formatoNumero.format(Number.isFinite(cantidad) ? cantidad : 0);
}

/**
 * "41.7%". Un valor nulo o no numérico se muestra como "—": un 0 % inventado
 * en un día sin datos es información falsa.
 */
export function porcentaje(valor, decimales = 1) {
  if (valor === null || valor === undefined) return '—';

  const cantidad = Number(valor);
  if (!Number.isFinite(cantidad)) return '—';

  return `${cantidad.toFixed(decimales)}%`;
}

/** Día local en formato "2026-11-21", el que espera <input type="date">. */
export function fechaISODia(valor = new Date()) {
  const fecha = aFecha(valor);
  if (!fecha) return '';

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

/**
 * "2026-11-21" → Date a medianoche local.
 * Necesario porque `new Date('2026-11-21')` se interpreta en UTC y en México
 * se leería como el día anterior.
 */
export function diaDesdeISO(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;

  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}
