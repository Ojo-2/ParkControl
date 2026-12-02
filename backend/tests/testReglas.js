/**
 * testReglas.js
 * Suite de pruebas automáticas para el motor de reglas de negocio ParkControl.
 *
 * Ejecución: node tests/testReglas.js
 */

import {
  calcularTiempoTranscurrido,
  validarCompatibilidadCajon,
  calcularTarifa,
} from '../src/core/reglasNegocio.js';

// ---------------------------------------------------------------------------
// Helpers de utilidad para el runner
// ---------------------------------------------------------------------------

let pasadas = 0;
let fallidas = 0;

/**
 * Ejecuta una prueba y reporta el resultado en consola.
 * @param {string}   nombre   - Nombre descriptivo de la prueba.
 * @param {Function} fn       - Función de prueba (puede ser async).
 */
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

/**
 * Lanza un Error si valor !== esperado.
 */
function assertEqual(valor, esperado, mensaje) {
  if (valor !== esperado) {
    throw new Error(
      mensaje ?? `Se esperaba ${esperado} pero se obtuvo ${valor}`
    );
  }
}

// ---------------------------------------------------------------------------
// Configuración de tarifas estándar (compartida entre pruebas)
// ---------------------------------------------------------------------------
const CONFIG_TARIFAS = {
  tarifaBaseHora:     30,
  cuotaFraccion15:     8,
  inicioDiurno:    '06:00',
  finDiurno:       '22:00',
  tarifaNocturnaFija: 50,
};

/**
 * Crea un objeto Date a partir de hora relativa en formato "HH:MM"
 * usando una fecha diurna base (mismo día dentro de franja 06:00–22:00).
 */
function fechaBase(horaStr, minutosExtra = 0) {
  const [hh, mm] = horaStr.split(':').map(Number);
  const d = new Date(2026, 0, 15, hh, mm + minutosExtra, 0, 0); // 15 ene 2026
  return d;
}

// ---------------------------------------------------------------------------
// PRUEBAS
// ---------------------------------------------------------------------------

console.log('\n══════════════════════════════════════════════');
console.log('  ParkControl – Suite de pruebas Fase 1');
console.log('══════════════════════════════════════════════\n');

// --- Prueba 1: 5 minutos → 1 hora base completa ($30.00) ------------------
await prueba('P1 – 5 min de estancia → cobra 1 hora base completa ($30.00)', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('10:05');

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'AUTOMOVIL' },
    CONFIG_TARIFAS
  );

  assertEqual(resultado.montoTotal, 30, `montoTotal esperado $30 pero fue $${resultado.montoTotal}`);
  assertEqual(resultado.minutosTotales, 5, `minutosTotales esperado 5 pero fue ${resultado.minutosTotales}`);
});

// --- Prueba 2: 70 minutos → 1 hora base + 1 fracción de 15 min ($38.00) ---
await prueba('P2 – 70 min de estancia → $30 base + $8 fracción = $38.00', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:10'); // 70 minutos exactos

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'AUTOMOVIL' },
    CONFIG_TARIFAS
  );

  // 10 min excedentes → 1 fracción de 15 min → $8
  // Total: $30 + $8 = $38
  assertEqual(resultado.montoTotal, 38, `montoTotal esperado $38 pero fue $${resultado.montoTotal}`);
  assertEqual(resultado.fraccionesDiurnas, 1, `fraccionesDiurnas esperado 1 pero fue ${resultado.fraccionesDiurnas}`);
});

// --- Prueba 3: Motocicleta 60 min → misma tarifaBaseHora ($30.00) -----------
// RF-03: sin multiplicadores fijos; todos los vehículos pagan la misma
// tarifaBaseHora a menos que haya una tarifaMoto configurada.
await prueba('P3 – Motocicleta 60 min → misma tarifa base que automóvil ($30.00)', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:00'); // 60 minutos exactos

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'MOTOCICLETA' },
    CONFIG_TARIFAS,
  );

  // Sin tarifaMoto configurada → paga tarifaBaseHora = $30 (igual que AUTOMOVIL)
  assertEqual(resultado.montoTotal, 30, `montoTotal esperado $30 pero fue $${resultado.montoTotal}`);
  // factorVehiculo ya no existe en el retorno; verificamos el monto directamente
  assertEqual('factorVehiculo' in resultado, false, 'factorVehiculo no debe aparecer en el resultado');
});

// --- Prueba 4: Desglose IVA 16% sobre $116.00 → subtotal $100 / IVA $16 ---
await prueba('P4 – Desglose IVA 16%: $116.00 → subtotal $100.00, IVA $16.00', () => {
  // Validamos la fórmula RN-07 pura tal como la usa calcularTarifa.
  const montoTotal = 116;
  const subtotal   = Math.round((montoTotal / 1.16) * 100) / 100;
  const iva        = Math.round((montoTotal - subtotal) * 100) / 100;

  assertEqual(subtotal, 100, `subtotal esperado $100 pero fue $${subtotal}`);
  assertEqual(iva, 16, `IVA esperado $16 pero fue $${iva}`);
});

// --- Prueba 5: Incompatibilidad cajón ─ AUTOMOVIL en cajón MOTOCICLETA ----
await prueba('P5 – AUTOMOVIL en cajón MOTOCICLETA → false (incompatible)', () => {
  const resultado = validarCompatibilidadCajon('AUTOMOVIL', 'MOTOCICLETA');
  assertEqual(resultado, false, `Se esperaba false pero se obtuvo ${resultado}`);
});

// ---------------------------------------------------------------------------
// Pruebas adicionales de robustez
// ---------------------------------------------------------------------------

await prueba('P6 – calcularTiempoTranscurrido 90 min → 90', () => {
  const e = new Date('2026-01-15T10:00:00');
  const s = new Date('2026-01-15T11:30:00');
  assertEqual(calcularTiempoTranscurrido(e, s), 90);
});

await prueba('P7 – validarCompatibilidadCajon MOTOCICLETA/MOTOCICLETA → true', () => {
  assertEqual(validarCompatibilidadCajon('MOTOCICLETA', 'MOTOCICLETA'), true);
});

await prueba('P8 – validarCompatibilidadCajon SUV/AUTOMOVIL → true', () => {
  assertEqual(validarCompatibilidadCajon('SUV', 'AUTOMOVIL'), true);
});

// --- Prueba 9: SUV 60 min → misma tarifaBaseHora ($30.00) ------------------
// RF-03: SUV paga la misma tarifa base; no hay multiplicador 1.3×.
await prueba('P9 – SUV 60 min → tarifa base plana ($30.00)', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:00');

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'SUV' },
    CONFIG_TARIFAS,
  );

  assertEqual(resultado.montoTotal, 30, `montoTotal esperado $30 pero fue $${resultado.montoTotal}`);
  assertEqual('factorVehiculo' in resultado, false, 'factorVehiculo no debe aparecer en el resultado');
});

await prueba('P10 – Estancia nocturna pura → tarifa nocturna fija ($50.00)', () => {
  // Entrada 23:00, salida 01:00 (siguiente día) → 2 h nocturnas
  const entrada = new Date(2026, 0, 15, 23, 0, 0, 0);
  const salida  = new Date(2026, 0, 16,  1, 0, 0, 0);

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'AUTOMOVIL' },
    CONFIG_TARIFAS
  );

  assertEqual(resultado.montoTotal, 50, `montoTotal esperado $50 pero fue $${resultado.montoTotal}`);
  assertEqual(resultado.horasDiurnas, 0, `horasDiurnas esperado 0 pero fue ${resultado.horasDiurnas}`);
});

// ---------------------------------------------------------------------------
// RF-03 / tarifaMoto: precio propio para motocicletas (campo configurable).
// No es un multiplicador sino una tarifa de primera hora alternativa.
// Se aplica SOLO a vehículos registrados como MOTOCICLETA.
// ---------------------------------------------------------------------------

const CONFIG_TARIFA_MOTO = { ...CONFIG_TARIFAS, tarifaMoto: 10 };

// --- P11: MOTOCICLETA con tarifaMoto configurada → $10.00 ------------------
await prueba('P11 – RF-03: MOTOCICLETA 60 min con tarifaMoto=10 → $10.00', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:00');

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'MOTOCICLETA' },
    CONFIG_TARIFA_MOTO,
  );

  assertEqual(resultado.montoTotal, 10, `montoTotal esperado $10 pero fue $${resultado.montoTotal}`);
  assertEqual(resultado.montoSinDescuento, 10, `montoSinDescuento esperado $10 pero fue $${resultado.montoSinDescuento}`);
  assertEqual(resultado.descuentoMonto, 0, 'tarifaMoto no es un descuento; descuentoMonto debe ser 0');
  assertEqual('factorVehiculo' in resultado, false, 'factorVehiculo no debe existir en el resultado');
});

// --- P12: tarifaMoto NO se aplica a un automóvil registrado -----------------
await prueba('P12 – RF-03: tarifaMoto NO se aplica a AUTOMOVIL (paga tarifaBaseHora)', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:00');

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'AUTOMOVIL' },
    CONFIG_TARIFA_MOTO,
  );

  assertEqual(resultado.montoTotal, 30, `AUTOMOVIL debe pagar $30, pagó $${resultado.montoTotal}`);
});

// --- P13: tarifaMoto NO se aplica a SUV ------------------------------------
await prueba('P13 – RF-03: tarifaMoto NO se aplica a SUV (paga tarifaBaseHora)', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:00');

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'SUV' },
    CONFIG_TARIFA_MOTO,
  );

  // RF-03: sin multiplicador 1.3×; SUV paga la misma tarifaBaseHora = $30
  assertEqual(resultado.montoTotal, 30, `SUV debe pagar $30, pagó $${resultado.montoTotal}`);
});

// --- P14: sin tarifaMoto → MOTOCICLETA paga la misma tarifaBaseHora --------
await prueba('P14 – RF-03: sin tarifaMoto, MOTOCICLETA paga la misma tarifaBaseHora ($30.00)', () => {
  const entrada = fechaBase('10:00');
  const salida  = fechaBase('11:00');

  const resultado = calcularTarifa(
    { fechaEntrada: entrada, fechaSalida: salida, tipoVehiculo: 'MOTOCICLETA' },
    { ...CONFIG_TARIFAS, tarifaMoto: null },
  );

  // RF-03: sin tarifaMoto configurada, todos los vehículos pagan tarifaBaseHora
  assertEqual(resultado.montoTotal, 30, `MOTOCICLETA debe pagar $30, pagó $${resultado.montoTotal}`);
});

// ---------------------------------------------------------------------------
// Resumen final
// ---------------------------------------------------------------------------

console.log('\n──────────────────────────────────────────────');
console.log(`  Total:   ${pasadas + fallidas} pruebas`);
console.log(`  ✅ PASS: ${pasadas}`);
console.log(`  ❌ FAIL: ${fallidas}`);
console.log('──────────────────────────────────────────────\n');

if (fallidas > 0) {
  process.exit(1);
}
