/**
 * api.js
 * Capa de acceso a la API REST de ParkControl.
 * Todos los errores HTTP se propagan como Error con el mensaje del backend.
 *
 * La URL base se define en VITE_API_URL (Vercel/producción); en desarrollo
 * se usa el backend local en el puerto 3001.
 */

const RAIZ_API = import.meta.env.VITE_API_URL || 'http://localhost:3001';
// Acepta VITE_API_URL con o sin el sufijo /api
const API_BASE = /\/api\/?$/.test(RAIZ_API)
  ? RAIZ_API.replace(/\/+$/, '')
  : `${RAIZ_API.replace(/\/+$/, '')}/api`;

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
// Sesión y configuración inicial
// ---------------------------------------------------------------------------

/**
 * GET /api/autenticacion/estado-inicial
 * Consulta pública que informa si falta registrar el primer administrador.
 * @returns {Promise<{ requiereConfiguracion: boolean }>}
 */
export async function getEstadoInicial() {
  return request('GET', '/autenticacion/estado-inicial');
}

/**
 * POST /api/autenticacion/registro-inicial
 * Registra el primer administrador del sistema.
 * @param {{ nombre: string, usuario: string, contrasena: string }} datos
 * @returns {Promise<object>} Usuario creado (sin contraseña).
 */
export async function registrarAdminInicial(datos) {
  return request('POST', '/autenticacion/registro-inicial', datos);
}

/** POST /api/autenticacion/sesion
 *  @param {{ usuario: string, contrasena: string }} credenciales
 *  @returns {Promise<{ usuario: object, iniciadaEn: string }>} */
export async function iniciarSesion(credenciales) {
  return request('POST', '/autenticacion/sesion', credenciales);
}

/**
 * POST /api/autenticacion/recuperar-totp
 * Restablece la contraseña verificando el código TOTP del authenticator.
 * @param {{ usuario: string, codigoTotp: string, nuevaContrasena: string }} datos
 * @returns {Promise<object>} Usuario actualizado (sin material sensible).
 */
export async function recuperarContrasenaTotp(datos) {
  return request('POST', '/autenticacion/recuperar-totp', datos);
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

/** GET /api/infraestructura/pisos — lista de todos los pisos */
export async function getPisos() {
  return request('GET', '/infraestructura/pisos');
}

/** POST /api/infraestructura/pisos — crea un nuevo piso (máx. 10)
 *  @param {{ nombre: string }} datos */
export async function crearPiso(datos) {
  return request('POST', '/infraestructura/pisos', datos);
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

// ---------------------------------------------------------------------------
// Suscripciones (RF-05 / RF-06)
// ---------------------------------------------------------------------------

/** GET /api/suscripciones?soloActivas=true */
export async function getSuscripciones({ soloActivas = false } = {}) {
  return request('GET', `/suscripciones${soloActivas ? '?soloActivas=true' : ''}`);
}

/** GET /api/suscripciones/placa/:placa — badge en caja */
export async function getSuscripcionPorPlaca(placa) {
  return request('GET', `/suscripciones/placa/${encodeURIComponent(placa)}`);
}

/** POST /api/suscripciones */
export async function crearSuscripcion(datos) {
  return request('POST', '/suscripciones', datos);
}

// ---------------------------------------------------------------------------
// Arqueo de caja
// ---------------------------------------------------------------------------

/** GET /api/suscripciones/arqueo?desde=ISO */
export async function getArqueoCaja(desde) {
  const q = desde ? `?desde=${encodeURIComponent(desde)}` : '';
  return request('GET', `/suscripciones/arqueo${q}`);
}

// ---------------------------------------------------------------------------
// OCR — lectura real de placa desde imagen
// ---------------------------------------------------------------------------

/**
 * POST /api/estancias/ocr
 * Envía una imagen al backend para extraer el texto de la placa con Tesseract.js.
 *
 * @param {File} archivo - Objeto File proveniente de un <input type="file">
 * @returns {Promise<{ placa: string, confianza: number, textoBruto: string }>}
 */
export async function escanearPlacaOCR(archivo) {
  const formData = new FormData();
  formData.append('imagen', archivo);

  const res  = await fetch(`${API_BASE}/estancias/ocr`, {
    method: 'POST',
    body:   formData,
    // No incluir 'Content-Type': el navegador lo fija con el boundary correcto
  });

  const data = await res.json();

  if (!res.ok || data.ok === false) {
    throw new Error(data.mensaje ?? `Error OCR ${res.status}`);
  }

  return data;   // { ok, placa, confianza, textoBruto }
}
