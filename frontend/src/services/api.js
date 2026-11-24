/**
 * api.js
 * Capa de acceso a la API REST de ParkControl.
 * Todos los errores HTTP se propagan como Error con el mensaje del backend.
 */

const API_BASE = 'http://localhost:3000/api';

/** Wrapper genérico que lanza si ok === false o HTTP >= 400. */
async function request(method, path, body) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, options);
  const data = await res.json();

  if (!res.ok || data.ok === false) {
    throw new Error(data.mensaje ?? `Error ${res.status}`);
  }

  return data.data;
}

/** GET /api/infraestructura/cajones
 *  Retorna la matriz de pisos con sus cajones y resúmenes. */
export async function getMapaCajones() {
  return request('GET', '/infraestructura/cajones');
}

/** POST /api/estancias/entrada
 *  @param {{ placa, tipoVehiculo, cajonId, fechaEntradaOverride? }} datos */
export async function registrarEntrada(datos) {
  return request('POST', '/estancias/entrada', datos);
}

/** GET /api/estancias/salida/:placa
 *  Retorna { estancia, cotizacion, descuento } sin finalizar la estancia.
 *  @param {string} placa
 *  @param {string} [descuentoId] - Promoción activa a cotizar. */
export async function consultarSalida(placa, descuentoId) {
  const consulta = descuentoId ? `?descuentoId=${encodeURIComponent(descuentoId)}` : '';
  return request('GET', `/estancias/salida/${encodeURIComponent(placa)}${consulta}`);
}

/** POST /api/estancias/pago
 *  @param {{ estanciaId, metodoPago, requiereFactura, datosFiscales?, descuentoId? }} datosPago */
export async function procesarPago(datosPago) {
  return request('POST', '/estancias/pago', datosPago);
}

// ---------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------

/** POST /api/autenticacion/sesion
 *  @param {{ usuario: string, contrasena: string }} credenciales
 *  @returns {Promise<{ usuario: object, iniciadaEn: string }>} */
export async function iniciarSesion(credenciales) {
  return request('POST', '/autenticacion/sesion', credenciales);
}

// ---------------------------------------------------------------------------
// Tarifas y promociones
// ---------------------------------------------------------------------------

/** GET /api/tarifas — política vigente + promociones. */
export async function getTarifas() {
  return request('GET', '/tarifas');
}

/** PUT /api/tarifas — devuelve la política completa actualizada. */
export async function actualizarTarifas(politica) {
  return request('PUT', '/tarifas', politica);
}

/** POST /api/tarifas/descuentos @param {{ nombre, porcentaje }} */
export async function crearDescuento(datos) {
  return request('POST', '/tarifas/descuentos', datos);
}

/** PATCH /api/tarifas/descuentos/:id @param {{ nombre?, porcentaje?, activo? }} */
export async function actualizarDescuento(id, cambios) {
  return request('PATCH', `/tarifas/descuentos/${encodeURIComponent(id)}`, cambios);
}

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------

/** GET /api/usuarios — cuentas sin contraseña. */
export async function getUsuarios() {
  return request('GET', '/usuarios');
}

/** POST /api/usuarios @param {{ nombre, usuario, contrasena, rol }} */
export async function crearUsuario(datos) {
  return request('POST', '/usuarios', datos);
}

/** PATCH /api/usuarios/:id @param {{ nombre?, rol?, contrasena?, activo?, solicitanteId? }} */
export async function actualizarUsuario(id, cambios) {
  return request('PATCH', `/usuarios/${encodeURIComponent(id)}`, cambios);
}

// ---------------------------------------------------------------------------
// Infraestructura (administración)
// ---------------------------------------------------------------------------

/** POST /api/infraestructura/cajones
 *  @param {{ pisoId: string, codigo: string, categoria: string }} datosCajon */
export async function crearCajon(datosCajon) {
  return request('POST', '/infraestructura/cajones', datosCajon);
}

/** PATCH /api/infraestructura/cajones/:id @param {{ estado }} */
export async function actualizarCajon(id, cambios) {
  return request('PATCH', `/infraestructura/cajones/${encodeURIComponent(id)}`, cambios);
}

/** DELETE /api/infraestructura/cajones/:id */
export async function eliminarCajon(id) {
  return request('DELETE', `/infraestructura/cajones/${encodeURIComponent(id)}`);
}

// ---------------------------------------------------------------------------
// Reportes
// ---------------------------------------------------------------------------

/** GET /api/reportes/dia?fecha=YYYY-MM-DD */
export async function getReporteDia(fecha) {
  const consulta = fecha ? `?fecha=${encodeURIComponent(fecha)}` : '';
  return request('GET', `/reportes/dia${consulta}`);
}
