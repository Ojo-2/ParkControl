/**
 * testMetricas.js
 * Pruebas del motor de tarifas con descuento y de las métricas del reporte.
 *
 * Ejecución: node tests/testMetricas.js
 */

import { calcularTarifa } from '../src/core/reglasNegocio.js';
import {
  calcularOcupacion,
  construirHistorial,
  esFechaISOValida,
  limitesDelDia,
  minutosSolapados,
  resumirIngresos,
} from '../src/core/metricas.js';

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------
let pasadas = 0;
let fallidas = 0;

async function prueba(nombre, fn) {
  try {
    await fn();
    console.log(`  ✅  PASS  ${nombre}`);
    pasadas++;
  } catch (err) {
    console.error(`  ❌  FAIL  ${nombre}`);
    console.error(`           ${err.message}`);
    fallidas++;
  }
}

function assertEqual(valor, esperado, mensaje) {
  if (valor !== esperado) {
    throw new Error(mensaje ?? `Se esperaba ${JSON.stringify(esperado)} y se obtuvo ${JSON.stringify(valor)}`);
  }
}

const CONFIG_TARIFAS = {
  tarifaBaseHora: 30,
  cuotaFraccion15: 8,
  inicioDiurno: '06:00',
  finDiurno: '22:00',
  tarifaNocturnaFija: 50,
};

function fechaBase(hora, minutosExtra = 0) {
  const [hh, mm] = hora.split(':').map(Number);
  return new Date(2026, 0, 15, hh, mm + minutosExtra, 0, 0);
}

function estancia({ id = 'EST-1', entrada, salida = null, estado = 'FINALIZADA', pagoId = null, cajon = 'A-01' } = {}) {
  return {
    id,
    placa: 'ABC123',
    tipoVehiculo: 'AUTOMOVIL',
    cajonId: cajon,
    codigoCajon: cajon,
    pisoId: 'PISO-1',
    fechaEntrada: entrada.toISOString(),
    fechaSalida: salida ? salida.toISOString() : null,
    estado,
    pagoId,
  };
}

console.log('\n══════════════════════════════════════════════');
console.log('  ParkControl – Métricas y descuentos');
console.log('══════════════════════════════════════════════\n');

// --- Descuentos -----------------------------------------------------------

await prueba('M1 – Descuento 50 % sobre $30 → total $15.00, subtotal $12.93, IVA $2.07', () => {
  const resultado = calcularTarifa(
    { fechaEntrada: fechaBase('10:00'), fechaSalida: fechaBase('10:05'), tipoVehiculo: 'AUTOMOVIL' },
    CONFIG_TARIFAS,
    50,
  );

  assertEqual(resultado.montoSinDescuento, 30);
  assertEqual(resultado.descuentoPorcentaje, 50);
  assertEqual(resultado.descuentoMonto, 15);
  assertEqual(resultado.montoTotal, 15);
  assertEqual(resultado.subtotal, 12.93);
  assertEqual(resultado.iva, 2.07);
});

await prueba('M2 – Sin descuento los importes son idénticos a la regla original', () => {
  const datos = { fechaEntrada: fechaBase('10:00'), fechaSalida: fechaBase('11:10'), tipoVehiculo: 'AUTOMOVIL' };
  const conCero = calcularTarifa(datos, CONFIG_TARIFAS, 0);
  const sinTercerArgumento = calcularTarifa(datos, CONFIG_TARIFAS);

  assertEqual(conCero.montoTotal, 38);
  assertEqual(sinTercerArgumento.montoTotal, 38);
  assertEqual(conCero.descuentoMonto, 0);
  assertEqual(conCero.montoSinDescuento, sinTercerArgumento.montoTotal);
});

await prueba('M3 – Porcentajes fuera de rango se normalizan a 0–100', () => {
  const datos = { fechaEntrada: fechaBase('10:00'), fechaSalida: fechaBase('10:30'), tipoVehiculo: 'AUTOMOVIL' };

  assertEqual(calcularTarifa(datos, CONFIG_TARIFAS, -20).descuentoPorcentaje, 0);
  assertEqual(calcularTarifa(datos, CONFIG_TARIFAS, 250).descuentoPorcentaje, 100);
  assertEqual(calcularTarifa(datos, CONFIG_TARIFAS, 250).montoTotal, 0);
});

// --- Ventana del día ------------------------------------------------------

await prueba('M4 – límitesDelDia cubre 00:00:00.000 a 23:59:59.999 local', () => {
  const { desde, hasta } = limitesDelDia('2026-01-15');

  assertEqual(desde.getDate(), 15);
  assertEqual(desde.getHours(), 0);
  assertEqual(desde.getMinutes(), 0);
  assertEqual(hasta.getDate(), 15);
  assertEqual(hasta.getHours(), 23);
  assertEqual(hasta.getMinutes(), 59);
});

await prueba('M5 – esFechaISOValida rechaza días inexistentes y formatos parciales', () => {
  assertEqual(esFechaISOValida('2026-01-15'), true);
  assertEqual(esFechaISOValida('2026-02-30'), false);
  assertEqual(esFechaISOValida('15/01/2026'), false);
  assertEqual(esFechaISOValida('2026-1-5'), false);
});

await prueba('M6 – minutosSolapados recorta una estancia que cruza medianoche', () => {
  const { desde, hasta } = limitesDelDia('2026-01-15');
  const siguiente = limitesDelDia('2026-01-16');

  const entrada = new Date(2026, 0, 15, 22, 0, 0);
  const salida = new Date(2026, 0, 16, 2, 0, 0);

  assertEqual(minutosSolapados(entrada, salida, desde, hasta), 120);
  assertEqual(minutosSolapados(entrada, salida, siguiente.desde, siguiente.hasta), 120);
});

// --- Ingresos -------------------------------------------------------------

await prueba('M7 – resumirIngresos ignora pagos fuera de la ventana y separa métodos', () => {
  const { desde, hasta } = limitesDelDia('2026-01-15');

  const pagos = [
    { id: 'PAG-1', creadoEn: new Date(2026, 0, 15, 9, 0, 0).toISOString(), cobro: { montoTotal: 30 }, detallesPago: { metodoPago: 'EFECTIVO' } },
    { id: 'PAG-2', creadoEn: new Date(2026, 0, 15, 18, 30, 0).toISOString(), cobro: { montoTotal: 38 }, detallesPago: { metodoPago: 'TARJETA' } },
    { id: 'PAG-3', creadoEn: new Date(2026, 0, 16, 0, 5, 0).toISOString(), cobro: { montoTotal: 99 }, detallesPago: { metodoPago: 'EFECTIVO' } },
  ];

  const resumen = resumirIngresos(pagos, desde, hasta);

  assertEqual(resumen.total, 68);
  assertEqual(resumen.pagos, 2);
  assertEqual(resumen.ticketPromedio, 34);
  assertEqual(resumen.porMetodo.EFECTIVO.total, 30);
  assertEqual(resumen.porMetodo.TARJETA.total, 38);
});

await prueba('M8 – Un día sin pagos devuelve total 0 y ticket promedio 0', () => {
  const { desde, hasta } = limitesDelDia('2026-01-15');
  const resumen = resumirIngresos([], desde, hasta);

  assertEqual(resumen.total, 0);
  assertEqual(resumen.pagos, 0);
  assertEqual(resumen.ticketPromedio, 0);
});

// --- Ocupación ------------------------------------------------------------

await prueba('M9 – Un día completo con 60 min en 4 cajones → 1.0 %', () => {
  const { desde, hasta } = limitesDelDia('2026-01-15');
  const estancias = [
    estancia({ entrada: new Date(2026, 0, 15, 10, 0, 0), salida: new Date(2026, 0, 15, 11, 0, 0) }),
  ];

  const ocupacion = calcularOcupacion(estancias, 4, desde, hasta, new Date(2026, 0, 20));

  assertEqual(ocupacion.hayDatos, true);
  assertEqual(ocupacion.minutosDisponibles, 5760);
  assertEqual(ocupacion.minutosOcupados, 60);
  assertEqual(ocupacion.porcentaje, 1);
});

await prueba('M10 – Un día futuro no tiene datos en lugar de 0 %', () => {
  const { desde, hasta } = limitesDelDia('2030-01-01');
  const ocupacion = calcularOcupacion([], 4, desde, hasta, new Date(2026, 0, 15));

  assertEqual(ocupacion.hayDatos, false);
  assertEqual(ocupacion.porcentaje, null);
});

await prueba('M11 – El día en curso sólo cuenta los minutos transcurridos', () => {
  const { desde, hasta } = limitesDelDia('2026-01-15');
  // A las 12:00 han pasado 720 minutos por 4 cajones = 2880
  const ocupacion = calcularOcupacion(
    [estancia({ entrada: new Date(2026, 0, 15, 10, 0, 0), salida: new Date(2026, 0, 15, 12, 0, 0) })],
    4,
    desde,
    hasta,
    new Date(2026, 0, 15, 12, 0, 0),
  );

  assertEqual(ocupacion.minutosDisponibles, 2880);
  assertEqual(ocupacion.minutosOcupados, 120);
  assertEqual(ocupacion.porcentaje, 4.2);
});

// --- Historial ------------------------------------------------------------

await prueba('M12 – construirHistorial une el pago y deja la estancia activa sin monto', () => {
  const pagos = [
    {
      id: 'PAG-9',
      estanciaId: 'EST-1',
      cobro: { montoTotal: 38 },
      detallesPago: { metodoPago: 'TARJETA' },
    },
  ];

  const estancias = [
    estancia({
      id: 'EST-1',
      entrada: new Date(2026, 0, 15, 10, 0, 0),
      salida: new Date(2026, 0, 15, 11, 10, 0),
      pagoId: 'PAG-9',
    }),
    estancia({
      id: 'EST-2',
      entrada: new Date(2026, 0, 15, 14, 0, 0),
      estado: 'ACTIVA',
    }),
  ];

  const [activa, cerrada] = construirHistorial(estancias, pagos);

  assertEqual(cerrada.monto, 38);
  assertEqual(cerrada.metodoPago, 'TARJETA');
  assertEqual(cerrada.folioPago, 'PAG-9');
  assertEqual(cerrada.minutos, 70);

  assertEqual(activa.monto, null);
  assertEqual(activa.minutos, null);
  assertEqual(activa.estado, 'ACTIVA');
});

// ---------------------------------------------------------------------------
console.log('\n──────────────────────────────────────────────');
console.log(`  Total:   ${pasadas + fallidas} pruebas`);
console.log(`  ✅ PASS: ${pasadas}`);
console.log(`  ❌ FAIL: ${fallidas}`);
console.log('──────────────────────────────────────────────\n');

if (fallidas > 0) process.exit(1);
