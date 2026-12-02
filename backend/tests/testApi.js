/**
 * testApi.js
 * Suite de integración para la API REST de ParkControl.
 *
 * Requisito previo: el servidor debe estar corriendo en localhost:3001.
 *   → npm start  (en otra terminal)
 * Ejecución:
 *   → node tests/testApi.js
 */

const BASE = 'http://localhost:3001/api';

// ---------------------------------------------------------------------------
// Runner liviano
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

function assertEqual(valor, esperado, msg) {
  if (valor !== esperado) {
    throw new Error(msg ?? `Esperado: ${JSON.stringify(esperado)}  Obtenido: ${JSON.stringify(valor)}`);
  }
}

function assertTrue(valor, msg) {
  if (!valor) throw new Error(msg ?? `Se esperaba verdadero, obtuvo: ${valor}`);
}

async function post(ruta, body) {
  const res  = await fetch(`${BASE}${ruta}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function get(ruta) {
  const res = await fetch(`${BASE}${ruta}`);
  return { status: res.status, body: await res.json() };
}

async function patch(ruta, body) {
  const res = await fetch(`${BASE}${ruta}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function put(ruta, body) {
  const res = await fetch(`${BASE}${ruta}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function del(ruta) {
  const res = await fetch(`${BASE}${ruta}`, { method: 'DELETE' });
  return { status: res.status, body: await res.json() };
}

// ---------------------------------------------------------------------------
// Reiniciar datos antes de las pruebas
// ---------------------------------------------------------------------------
import { readFile, writeFile } from 'fs/promises';
import { fileURLToPath }       from 'url';
import { dirname, join }       from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const RUTA_DATOS = join(__dirname, '../src/data/datosDemo.json');

const ESTADO_INICIAL = {
  pisos: [{ id: 'PISO-1', nombre: 'Planta Baja', estado: 'ACTIVO' }],
  cajones: [
    { id: 'A-01', pisoId: 'PISO-1', codigo: 'A-01', categoria: 'AUTOMOVIL',   estado: 'DISPONIBLE', estanciaActivaId: null },
    { id: 'A-02', pisoId: 'PISO-1', codigo: 'A-02', categoria: 'AUTOMOVIL',   estado: 'DISPONIBLE', estanciaActivaId: null },
    { id: 'M-01', pisoId: 'PISO-1', codigo: 'M-01', categoria: 'MOTOCICLETA', estado: 'DISPONIBLE', estanciaActivaId: null },
  ],
  estancias: [],
  pagos: [],
  usuarios: [
    { id: 'USR-1', nombre: 'Ana Ruiz', usuario: 'cajero', contrasena: 'caja1234', rol: 'CAJERO', activo: true, creadoEn: '2026-11-02T15:10:00.000Z' },
    { id: 'USR-2', nombre: 'Luis Márquez', usuario: 'admin', contrasena: 'admin1234', rol: 'ADMINISTRADOR', activo: true, creadoEn: '2026-11-02T15:12:00.000Z' },
  ],
  descuentos: [
    { id: 'DESC-1', nombre: 'Adulto mayor', porcentaje: 50, activo: true, creadoEn: '2026-11-05T17:00:00.000Z' },
    { id: 'DESC-2', nombre: 'Cliente frecuente', porcentaje: 10, activo: true, creadoEn: '2026-11-05T17:05:00.000Z' },
    { id: 'DESC-3', nombre: 'Promoción motocicleta', porcentaje: 20, activo: false, creadoEn: '2026-11-08T19:30:00.000Z' },
  ],
  configuracionTarifas: {
    tarifaBaseHora: 30, cuotaFraccion15: 8,
    inicioDiurno: '06:00', finDiurno: '22:00', tarifaNocturnaFija: 50,
    actualizadoEn: '2026-11-18T16:00:00.000Z',
  },
};

async function resetearDatos() {
  await writeFile(RUTA_DATOS, JSON.stringify(ESTADO_INICIAL, null, 2), 'utf-8');
}

// ---------------------------------------------------------------------------
// Pruebas
// ---------------------------------------------------------------------------

console.log('\n══════════════════════════════════════════════════');
console.log('  ParkControl – Suite de Integración API (Fase 2)');
console.log('══════════════════════════════════════════════════\n');

await resetearDatos();

// Estado compartido entre pruebas (simula flujo secuencial)
let estanciaId = null;
let estanciaMotoId = null;

// ── P1: Health check ──────────────────────────────────────────────────────
await prueba('P1 – Health check responde ok:true', async () => {
  const { status, body } = await get('/health');
  assertEqual(status, 200);
  assertEqual(body.ok, true);
});

// ── P2: Tablero inicial – todos disponibles ────────────────────────────────
await prueba('P2 – Tablero inicial: 3 cajones disponibles', async () => {
  const { status, body } = await get('/infraestructura/cajones');
  assertEqual(status, 200);
  assertEqual(body.ok, true);
  const piso = body.data[0];
  assertEqual(piso.resumen.disponibles, 3, `Esperaba 3 disponibles, encontró ${piso.resumen.disponibles}`);
  assertEqual(piso.resumen.ocupados,    0);
});

// ── P3: Registrar entrada AUTOMOVIL ────────────────────────────────────────
await prueba('P3 – Entrada AUTOMOVIL en A-01 → estancia ACTIVA', async () => {
  // Inyectamos fechaEntrada 2 horas atrás en franja diurna para garantizar cobro
  const dosHorasAtras = new Date(Date.now() - 2 * 60 * 60 * 1000);
  // Si cae en franja nocturna, forzar a las 10:00 de hoy
  const hora = dosHorasAtras.getHours();
  let fechaEntradaOverride;
  if (hora < 6 || hora >= 22) {
    const hoy = new Date();
    hoy.setHours(10, 0, 0, 0);
    fechaEntradaOverride = new Date(hoy.getTime() - 2 * 60 * 60 * 1000).toISOString();
  } else {
    fechaEntradaOverride = dosHorasAtras.toISOString();
  }

  const { status, body } = await post('/estancias/entrada', {
    placa: 'ABC-123', tipoVehiculo: 'AUTOMOVIL', cajonId: 'A-01',
    fechaEntradaOverride,
  });
  assertEqual(status, 201);
  assertEqual(body.ok, true);
  assertEqual(body.data.estado, 'ACTIVA');
  assertEqual(body.data.placa,  'ABC123');   // normalizada
  assertEqual(body.data.cajonId, 'A-01');
  estanciaId = body.data.id;
});

// ── P4: Registrar entrada MOTOCICLETA ──────────────────────────────────────
await prueba('P4 – Entrada MOTOCICLETA en M-01 → estancia ACTIVA', async () => {
  const unHoraAtras = new Date(Date.now() - 60 * 60 * 1000);
  const hora = unHoraAtras.getHours();
  let fechaEntradaOverride;
  if (hora < 6 || hora >= 22) {
    const hoy = new Date();
    hoy.setHours(11, 0, 0, 0);
    fechaEntradaOverride = new Date(hoy.getTime() - 60 * 60 * 1000).toISOString();
  } else {
    fechaEntradaOverride = unHoraAtras.toISOString();
  }

  const { status, body } = await post('/estancias/entrada', {
    placa: 'XYZ 789', tipoVehiculo: 'MOTOCICLETA', cajonId: 'M-01',
    fechaEntradaOverride,
  });
  assertEqual(status, 201);
  assertEqual(body.ok, true);
  assertEqual(body.data.placa, 'XYZ789');
  estanciaMotoId = body.data.id;
});

// ── P5: Tablero tras entradas – 2 ocupados ─────────────────────────────────
await prueba('P5 – Tablero tras 2 entradas: disponibles=1, ocupados=2', async () => {
  const { body } = await get('/infraestructura/cajones');
  const piso = body.data[0];
  assertEqual(piso.resumen.disponibles, 1);
  assertEqual(piso.resumen.ocupados,    2);
});

// ── P6: RN-05 – Placa duplicada → 409 ─────────────────────────────────────
await prueba('P6 – RN-05: placa duplicada → HTTP 409', async () => {
  const { status, body } = await post('/estancias/entrada', {
    placa: 'ABC123', tipoVehiculo: 'AUTOMOVIL', cajonId: 'A-02',
  });
  assertEqual(status, 409);
  assertEqual(body.ok, false);
  assertTrue(body.mensaje.includes('estancia activa'), `Mensaje inesperado: ${body.mensaje}`);
});

// ── P7: RN-10 – Incompatibilidad cajón → 422 ──────────────────────────────
// M-01 está OCUPADO (P4), usamos A-02 (AUTOMOVIL disponible) para probar
// que una MOTOCICLETA no puede entrar en un cajón de categoría AUTOMOVIL.
await prueba('P7 – RN-10: MOTOCICLETA en cajón AUTOMOVIL → HTTP 422', async () => {
  const { status, body } = await post('/estancias/entrada', {
    placa: 'NEW999', tipoVehiculo: 'MOTOCICLETA', cajonId: 'A-02',
  });
  assertEqual(status, 422);
  assertEqual(body.ok, false);
});

// ── P8: Consulta de salida – retorna cotización ────────────────────────────
await prueba('P8 – Consulta salida: cotización con montoTotal > 0', async () => {
  const { status, body } = await get('/estancias/salida/ABC123');
  assertEqual(status, 200);
  assertEqual(body.ok, true);
  assertTrue(body.data.cotizacion.montoTotal >= 30, `Monto debería ser ≥ $30, fue $${body.data.cotizacion.montoTotal}`);
  assertTrue(body.data.cotizacion.subtotal > 0);
  assertTrue(body.data.cotizacion.iva > 0);
  // La estancia sigue ACTIVA (no cerrada por la consulta)
  assertEqual(body.data.estancia.estado, 'ACTIVA');
});

// ── RN-12: promoción para motocicletas no se aplica a un automóvil ─────────
await prueba('P8b – RN-12: promoción MOTOCICLETA no se aplica a AUTOMOVIL registrado (422); sí a moto (200)', async () => {
  // Activar la promoción moto (DESC-3) restringida a MOTOCICLETA
  const activacion = await patch('/tarifas/descuentos/DESC-3', {
    activo: true, tipoVehiculoAplicable: 'MOTOCICLETA',
  });
  assertEqual(activacion.status, 200, `No se pudo activar la promoción moto: ${JSON.stringify(activacion.body)}`);

  // Vehículo registrado como AUTOMOVIL → no se puede aplicar
  const auto = await get('/estancias/salida/ABC123?descuentoId=DESC-3');
  assertEqual(auto.status, 422, `AUTOMOVIL no debería poder usar promoción moto: ${JSON.stringify(auto.body)}`);
  assertEqual(auto.body.ok, false);

  // Vehículo registrado como MOTOCICLETA → sí se puede aplicar
  const moto = await get('/estancias/salida/XYZ789?descuentoId=DESC-3');
  assertEqual(moto.status, 200, `MOTOCICLETA debería poder usar promoción moto: ${JSON.stringify(moto.body)}`);
  assertEqual(moto.body.data.cotizacion.descuentoPorcentaje, 20);

  // Una promoción sin restricción (adulto mayor) sigue aplicable a autos
  const adultoMayor = await get('/estancias/salida/ABC123?descuentoId=DESC-1');
  assertEqual(adultoMayor.status, 200);
  assertEqual(adultoMayor.body.data.cotizacion.descuentoPorcentaje, 50);
});

// ── P9: Registrar pago – cierra estancia y libera cajón ───────────────────
await prueba('P9 – Pago EFECTIVO: estancia FINALIZADA + cajón A-01 DISPONIBLE', async () => {
  assertTrue(estanciaId !== null, 'estanciaId no fue capturado en P3');

  const { status, body } = await post('/estancias/pago', {
    estanciaId,
    metodoPago:     'EFECTIVO',
    requiereFactura: false,
  });

  assertEqual(status, 201);
  assertEqual(body.ok, true);

  const pago = body.data;
  assertEqual(pago.facturacion.estadoFacturacion, 'PENDIENTE_GLOBAL');
  assertTrue(pago.cobro.montoTotal >= 30, `montoTotal debe ser ≥ $30`);
  assertTrue(pago.cobro.subtotal > 0);
  assertTrue(pago.cobro.iva > 0);
  assertTrue(typeof pago.facturacion.tokenAutofacturacion === 'string');

  // Verificar IVA: subtotal + iva ≈ montoTotal (tolerancia de redondeo $0.02)
  const diff = Math.abs((pago.cobro.subtotal + pago.cobro.iva) - pago.cobro.montoTotal);
  assertTrue(diff <= 0.02, `Desglose IVA incoherente: ${pago.cobro.subtotal} + ${pago.cobro.iva} ≠ ${pago.cobro.montoTotal}`);
});

// ── P10: Tablero post-pago – cajón A-01 liberado ──────────────────────────
await prueba('P10 – Post-pago: cajón A-01 vuelve a DISPONIBLE', async () => {
  const { body } = await get('/infraestructura/cajones');
  const cajones  = body.data[0].cajones;
  const cajonA01 = cajones.find((c) => c.id === 'A-01');
  assertEqual(cajonA01.estado, 'DISPONIBLE');
  assertEqual(cajonA01.estanciaActivaId, null);
});

// ── P11: Pago con factura individual ──────────────────────────────────────
await prueba('P11 – Pago con factura individual → FACTURADO_INDIVIDUAL', async () => {
  assertTrue(estanciaMotoId !== null, 'estanciaMotoId no fue capturado en P4');

  const { status, body } = await post('/estancias/pago', {
    estanciaId:      estanciaMotoId,
    metodoPago:      'TARJETA',
    requiereFactura: true,
    datosFiscales: {
      rfc:        'XAXX010101000',
      razonSocial: 'Público en General',
      codigoPostal: '06600',
      usoCFDI:    'G03',
    },
  });

  assertEqual(status, 201);
  assertEqual(body.ok, true);
  assertEqual(body.data.facturacion.estadoFacturacion, 'FACTURADO_INDIVIDUAL');
  assertTrue(body.data.facturacion.datosFiscales !== null);
});

// ── P12: Admin crea nuevo cajón dinámicamente ─────────────────────────────
await prueba('P12 – RF-11: crear cajón A-03 → estado DISPONIBLE', async () => {
  const { status, body } = await post('/infraestructura/cajones', {
    pisoId:    'PISO-1',
    codigo:    'A-03',
    categoria: 'AUTOMOVIL',
  });

  assertEqual(status, 201);
  assertEqual(body.ok, true);
  assertEqual(body.data.estado,    'DISPONIBLE');
  assertEqual(body.data.categoria, 'AUTOMOVIL');
});

// ── P13: Cajón duplicado → 409 ────────────────────────────────────────────
await prueba('P13 – Cajón duplicado → HTTP 409', async () => {
  const { status, body } = await post('/infraestructura/cajones', {
    pisoId: 'PISO-1', codigo: 'A-03', categoria: 'AUTOMOVIL',
  });
  assertEqual(status, 409);
  assertEqual(body.ok, false);
});

// ── P14: Tablero final – 4 cajones, todos disponibles ─────────────────────
await prueba('P14 – Tablero final: 4 cajones, todos DISPONIBLE', async () => {
  const { body } = await get('/infraestructura/cajones');
  const resumen  = body.data[0].resumen;
  assertEqual(resumen.total,       4);
  assertEqual(resumen.disponibles, 4);
  assertEqual(resumen.ocupados,    0);
});

// ═══ Fase 3: sesión, tarifas, administración y reportes ═══════════════════

// ── P15: Inicio de sesión correcto devuelve el rol ────────────────────────
await prueba('P15 – Login administrador → rol ADMINISTRADOR sin contraseña', async () => {
  const { status, body } = await post('/autenticacion/sesion', {
    usuario: 'admin', contrasena: 'admin1234',
  });

  assertEqual(status, 200);
  assertEqual(body.ok, true);
  assertEqual(body.data.usuario.rol, 'ADMINISTRADOR');
  assertEqual(body.data.usuario.contrasena, undefined, 'La contraseña no debe salir del servidor');
  assertTrue(typeof body.data.iniciadaEn === 'string');
});

// ── P16: Credenciales inválidas con mensaje único ─────────────────────────
await prueba('P16 – Contraseña incorrecta y cuenta inexistente → 401 con el mismo mensaje', async () => {
  const malaClave = await post('/autenticacion/sesion', {
    usuario: 'admin', contrasena: 'incorrecta',
  });
  const inexistente = await post('/autenticacion/sesion', {
    usuario: 'fantasma', contrasena: 'admin1234',
  });

  assertEqual(malaClave.status, 401);
  assertEqual(inexistente.status, 401);
  assertEqual(malaClave.body.mensaje, inexistente.body.mensaje, 'El mensaje no debe revelar qué cuentas existen');
});

// ── P17: Lectura de tarifas con promociones activas primero ───────────────
await prueba('P17 – GET tarifas: 3 promociones, las activas primero', async () => {
  const { status, body } = await get('/tarifas');

  assertEqual(status, 200);
  assertEqual(body.data.tarifaBaseHora, 30);
  assertEqual(body.data.descuentos.length, 3);
  assertEqual(body.data.descuentos[0].id, 'DESC-1');
  assertEqual(body.data.descuentos[2].id, 'DESC-3');
});

// ── P18: Validación y guardado de la política tarifaria ───────────────────
await prueba('P18 – PUT tarifas rechaza importes ≤ 0 y acepta los válidos', async () => {
  const invalido = await put('/tarifas', { tarifaBaseHora: 0 });
  assertEqual(invalido.status, 422);

  const franjaInvalida = await put('/tarifas', { inicioDiurno: '25:00' });
  assertEqual(franjaInvalida.status, 422);

  const valido = await put('/tarifas', { tarifaBaseHora: 32, cuotaFraccion15: 9 });
  assertEqual(valido.status, 200);
  assertEqual(valido.body.data.tarifaBaseHora, 32);
  assertEqual(valido.body.data.cuotaFraccion15, 9);
  assertTrue(valido.body.data.actualizadoEn !== null);
});

// ── P19: Estado operativo del cajón ───────────────────────────────────────
await prueba('P19 – PATCH cajón A-01: mantenimiento y regreso a disponible', async () => {
  const mantenimiento = await patch('/infraestructura/cajones/A-01', { estado: 'MANTENIMIENTO' });
  assertEqual(mantenimiento.status, 200);
  assertEqual(mantenimiento.body.data.estado, 'MANTENIMIENTO');

  const disponible = await patch('/infraestructura/cajones/A-01', { estado: 'DISPONIBLE' });
  assertEqual(disponible.body.data.estado, 'DISPONIBLE');

  const invalido = await patch('/infraestructura/cajones/A-01', { estado: 'OCUPADO' });
  assertEqual(invalido.status, 422);
});

// ── P20: Una estancia activa bloquea la baja del cajón ────────────────────
let estanciaBajaId = null;

await prueba('P20 – DELETE cajón ocupado → 409; liberado → 200', async () => {
  const entrada = await post('/estancias/entrada', {
    placa: 'BAJA111', tipoVehiculo: 'AUTOMOVIL', cajonId: 'A-02',
  });
  assertEqual(entrada.status, 201);
  estanciaBajaId = entrada.body.data.id;

  const bloqueada = await del('/infraestructura/cajones/A-02');
  assertEqual(bloqueada.status, 409);
  assertTrue(bloqueada.body.mensaje.includes('estancia activa'), `Mensaje inesperado: ${bloqueada.body.mensaje}`);

  await post('/estancias/pago', {
    estanciaId: estanciaBajaId, metodoPago: 'EFECTIVO', requiereFactura: false,
  });

  const liberada = await del('/infraestructura/cajones/A-03');
  assertEqual(liberada.status, 200);
  assertEqual(liberada.body.data.codigo, 'A-03');
});

// ── P21: Reporte diario con datos y validación de fecha ───────────────────
await prueba('P21 – GET reporte del día: ingresos, ocupación e historial', async () => {
  const { status, body } = await get('/reportes/dia');

  assertEqual(status, 200);
  assertTrue(body.data.ingresos.total > 0, 'El día tiene pagos registrados');
  assertTrue(body.data.ingresos.pagos >= 2);
  assertEqual(body.data.ocupacion.hayDatos, true);
  assertTrue(body.data.ocupacion.porcentaje >= 0);
  assertTrue(Array.isArray(body.data.estancias) && body.data.estancias.length > 0);
  assertTrue(body.data.estancias[0].placa !== undefined);

  const invalida = await get('/reportes/dia?fecha=2026-13-40');
  assertEqual(invalida.status, 422);
});

// ── P22: Cuentas de usuario ───────────────────────────────────────────────
await prueba('P22 – Alta de usuario, duplicado 409 y protección del último administrador', async () => {
  const alta = await post('/usuarios', {
    nombre: 'Marta Solís', usuario: 'marta', contrasena: 'marta1234', rol: 'CAJERO',
  });
  assertEqual(alta.status, 201);
  assertEqual(alta.body.data.activo, true);
  assertEqual(alta.body.data.contrasena, undefined);

  const duplicado = await post('/usuarios', {
    nombre: 'Otra Marta', usuario: 'MARTA', contrasena: 'marta1234', rol: 'CAJERO',
  });
  assertEqual(duplicado.status, 409);

  const autoBaja = await patch('/usuarios/USR-2', { activo: false, solicitanteId: 'USR-2' });
  assertEqual(autoBaja.status, 409);
  assertTrue(autoBaja.body.mensaje.includes('propia cuenta'), `Mensaje inesperado: ${autoBaja.body.mensaje}`);

  const bajaCajero = await patch(`/usuarios/${alta.body.data.id}`, { activo: false, solicitanteId: 'USR-2' });
  assertEqual(bajaCajero.status, 200);
  assertEqual(bajaCajero.body.data.activo, false);
});

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------
console.log('\n──────────────────────────────────────────────────');
console.log(`  Total:   ${pasadas + fallidas} pruebas`);
console.log(`  ✅ PASS: ${pasadas}`);
console.log(`  ❌ FAIL: ${fallidas}`);
console.log('──────────────────────────────────────────────────\n');

if (fallidas > 0) process.exit(1);
