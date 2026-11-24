/**
 * almacenamiento.js
 * Capa de persistencia sobre archivo JSON para ParkControl.
 *
 * Coordina la lectura/escritura del archivo datosDemo.json y orquesta
 * las reglas de negocio puras importadas desde el core.
 * Es la única capa que toca el sistema de archivos del servidor.
 */

import { readFile, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { randomUUID } from 'crypto';

import { normalizarPlaca }              from '../utils/normalizador.js';
import {
  validarCompatibilidadCajon,
  calcularTarifa,
}                                       from '../core/reglasNegocio.js';
import {
  calcularOcupacion,
  construirHistorial,
  limitesDelDia,
  minutosSolapados,
  resumirIngresos,
}                                       from '../core/metricas.js';

// ---------------------------------------------------------------------------
// Catálogos y validaciones compartidas por las funciones de administración
// ---------------------------------------------------------------------------
const ROLES_VALIDOS = ['CAJERO', 'ADMINISTRADOR'];
const ESTADOS_EDITABLES_CAJON = ['DISPONIBLE', 'MANTENIMIENTO'];
const CATEGORIAS_VALIDAS = ['AUTOMOVIL', 'MOTOCICLETA'];
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const LARGO_MINIMO_CONTRASENA = 6;

/** Error con el código HTTP que el router debe devolver. */
function errorHttp(mensaje, codigoHttp) {
  const err = new Error(mensaje);
  err.codigoHttp = codigoHttp;
  return err;
}

/** Copia del usuario sin la contraseña: nunca sale del servidor. */
function usuarioPublico(usuario) {
  const { contrasena: _contrasena, ...publico } = usuario;
  return publico;
}

/** Día local en formato YYYY-MM-DD para la respuesta del reporte. */
function formatearDia(fecha) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Número de tarifa positivo, redondeado a centavos. */
function numeroTarifa(valor, etiqueta, { permitirCero = false } = {}) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    throw errorHttp(`El campo ${etiqueta} debe ser numérico.`, 422);
  }
  if (permitirCero ? numero < 0 : numero <= 0) {
    throw errorHttp(
      permitirCero
        ? `El campo ${etiqueta} no puede ser negativo.`
        : `El campo ${etiqueta} debe ser mayor que cero.`,
      422,
    );
  }

  return Math.round(numero * 100) / 100;
}

/** Hora "HH:MM" de 24 horas. */
function validarHora(valor, etiqueta) {
  const hora = String(valor ?? '').trim();
  if (!FORMATO_HORA.test(hora)) {
    throw errorHttp(`El campo ${etiqueta} debe tener el formato HH:MM.`, 422);
  }
  return hora;
}


// ---------------------------------------------------------------------------
// Ruta absoluta al archivo de datos
// ---------------------------------------------------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const RUTA_DATOS = join(__dirname, 'datosDemo.json');

// ---------------------------------------------------------------------------
// Helpers de I/O
// ---------------------------------------------------------------------------

/** Lee y parsea el archivo JSON completo. */
async function leerDatos() {
  const raw = await readFile(RUTA_DATOS, 'utf-8');
  return JSON.parse(raw);
}

/** Serializa y escribe el objeto completo en el archivo JSON. */
async function guardarDatos(datos) {
  await writeFile(RUTA_DATOS, JSON.stringify(datos, null, 2), 'utf-8');
}

// ---------------------------------------------------------------------------
// Generador de tokens de autofacturación (RN-09)
// ---------------------------------------------------------------------------
function generarTokenAutofacturacion() {
  const ahora = new Date();
  const mes   = `${ahora.getFullYear()}${String(ahora.getMonth() + 1).padStart(2, '0')}`;
  return `AF-${randomUUID().split('-')[0].toUpperCase()}-${mes}`;
}

// ---------------------------------------------------------------------------
// API Pública del módulo
// ---------------------------------------------------------------------------

/**
 * Retorna pisos y cajones con sus estados actuales, agrupados.
 * @returns {Promise<{ pisos: Array, cajones: Array }>}
 */
export async function obtenerEstadoMatriz() {
  const { pisos, cajones } = await leerDatos();
  return { pisos, cajones };
}

/**
 * Busca una estancia en estado ACTIVA para la placa dada (normalizada).
 * @param {string} placa
 * @returns {Promise<object|null>}
 */
export async function buscarEstanciaActivaPorPlaca(placa) {
  const placaNorm    = normalizarPlaca(placa);
  const { estancias } = await leerDatos();
  return estancias.find(
    (e) => e.placa === placaNorm && e.estado === 'ACTIVA'
  ) ?? null;
}

/**
 * Registra la entrada de un vehículo al estacionamiento.
 *
 * Validaciones aplicadas:
 *  - Normalización de placa (RN-04)
 *  - Sin estancia activa duplicada (RN-05)
 *  - Compatibilidad de cajón (RN-10 / RN-03)
 *  - Cajón en estado DISPONIBLE (RN-03)
 *
 * @param {{ placa: string, tipoVehiculo: string, cajonId: string }} payload
 * @returns {Promise<object>} Estancia creada.
 */
export async function registrarEntrada({ placa, tipoVehiculo, cajonId, fechaEntradaOverride }) {
  const datos = await leerDatos();

  // 1. Normalizar placa
  const placaNorm = normalizarPlaca(placa);

  // 2. RN-05: sin estancia activa para esa placa
  const estanciaExistente = datos.estancias.find(
    (e) => e.placa === placaNorm && e.estado === 'ACTIVA'
  );
  if (estanciaExistente) {
    const err = new Error(`La placa ${placaNorm} ya tiene una estancia activa (ID: ${estanciaExistente.id})`);
    err.codigoHttp = 409;
    throw err;
  }

  // 3. Buscar cajón
  const cajon = datos.cajones.find((c) => c.id === cajonId);
  if (!cajon) {
    const err = new Error(`El cajón '${cajonId}' no existe`);
    err.codigoHttp = 404;
    throw err;
  }

  // 4. RN-03: cajón disponible
  if (cajon.estado !== 'DISPONIBLE') {
    const err = new Error(`El cajón '${cajonId}' no está disponible (estado: ${cajon.estado})`);
    err.codigoHttp = 409;
    throw err;
  }

  // 5. RN-10 / RN-03: compatibilidad tipo vehículo ↔ categoría cajón
  const compatible = validarCompatibilidadCajon(tipoVehiculo, cajon.categoria);
  if (!compatible) {
    const err = new Error(
      `Incompatibilidad: vehículo '${tipoVehiculo}' no puede asignarse al cajón de categoría '${cajon.categoria}'`
    );
    err.codigoHttp = 422;
    throw err;
  }

  // 6. Crear estancia
  const estanciaId = `EST-${Date.now()}`;
  const fechaEntrada = fechaEntradaOverride
    ? new Date(fechaEntradaOverride).toISOString()
    : new Date().toISOString();

  const nuevaEstancia = {
    id:           estanciaId,
    placa:        placaNorm,
    tipoVehiculo,
    cajonId:      cajon.id,
    codigoCajon:  cajon.codigo,
    pisoId:       cajon.pisoId,
    fechaEntrada,
    fechaSalida:  null,
    estado:       'ACTIVA',
    pagoId:       null,
  };

  // 7. Actualizar cajón
  cajon.estado          = 'OCUPADO';
  cajon.estanciaActivaId = estanciaId;

  // 8. Persistir
  datos.estancias.push(nuevaEstancia);
  await guardarDatos(datos);

  return nuevaEstancia;
}

/**
 * Calcula la cotización de salida sin cerrar la estancia.
 *
 * @param {string} placa
 * @param {string} [descuentoId] - Promoción activa a aplicar en la cotización.
 * @returns {Promise<{ estancia: object, cotizacion: object, descuento: object|null }>}
 */
export async function consultarSalida(placa, descuentoId) {
  const datos     = await leerDatos();
  const placaNorm = normalizarPlaca(placa);

  const estancia = datos.estancias.find(
    (e) => e.placa === placaNorm && e.estado === 'ACTIVA'
  );
  if (!estancia) {
    const err = new Error(`No se encontró estancia activa para la placa '${placaNorm}'`);
    err.codigoHttp = 404;
    throw err;
  }

  const descuento  = resolverDescuento(datos, descuentoId);
  const ahora      = new Date().toISOString();
  const cotizacion = calcularTarifa(
    {
      fechaEntrada:  estancia.fechaEntrada,
      fechaSalida:   ahora,
      tipoVehiculo:  estancia.tipoVehiculo,
    },
    datos.configuracionTarifas,
    descuento?.porcentaje ?? 0
  );

  return { estancia, cotizacion, descuento };
}

/**
 * Registra el pago, finaliza la estancia y libera el cajón.
 *
 * @param {{
 *   estanciaId:      string,
 *   metodoPago:      string,
 *   requiereFactura: boolean,
 *   datosFiscales?:  object,
 *   descuentoId?:    string
 * }} payload
 * @returns {Promise<object>} Pago registrado.
 */
export async function registrarPago({
  estanciaId,
  metodoPago,
  requiereFactura,
  datosFiscales,
  descuentoId,
}) {
  const datos = await leerDatos();

  // 1. Localizar estancia activa
  const estancia = datos.estancias.find(
    (e) => e.id === estanciaId && e.estado === 'ACTIVA'
  );
  if (!estancia) {
    const err = new Error(`No se encontró estancia activa con ID '${estanciaId}'`);
    err.codigoHttp = 404;
    throw err;
  }

  // 2. Calcular tarifa final al momento del pago, con la promoción elegida
  const descuento = resolverDescuento(datos, descuentoId);
  const fechaSalida = new Date().toISOString();
  const tarifa = calcularTarifa(
    {
      fechaEntrada:  estancia.fechaEntrada,
      fechaSalida,
      tipoVehiculo:  estancia.tipoVehiculo,
    },
    datos.configuracionTarifas,
    descuento?.porcentaje ?? 0
  );

  // 3. Estado de facturación (RN-08)
  const estadoFacturacion = requiereFactura && datosFiscales
    ? 'FACTURADO_INDIVIDUAL'
    : 'PENDIENTE_GLOBAL';

  // 4. Crear registro de pago (RN-07, RN-09)
  const pagoId = `PAG-${Date.now()}`;
  const nuevoPago = {
    id:            pagoId,
    estanciaId,
    placa:         estancia.placa,
    tipoVehiculo:  estancia.tipoVehiculo,
    cajonId:       estancia.cajonId,
    codigoCajon:   estancia.codigoCajon,
    fechaEntrada:  estancia.fechaEntrada,
    fechaSalida,
    tiempoTotalMinutos: tarifa.minutosTotales,
    desgloseTiempo: {
      horasDiurnas:     tarifa.horasDiurnas,
      fraccionesDiurnas: tarifa.fraccionesDiurnas,
      horasNocturnas:   tarifa.horasNocturnas,
    },
    cobro: {
      montoTotal: tarifa.montoTotal,
      subtotal:   tarifa.subtotal,
      iva:        tarifa.iva,
      moneda:     'MXN',
      descuento:  descuento
        ? {
            id:         descuento.id,
            nombre:     descuento.nombre,
            porcentaje: descuento.porcentaje,
            monto:      tarifa.descuentoMonto,
          }
        : null,
    },
    detallesPago: {
      metodoPago:   metodoPago ?? 'EFECTIVO',
      cajeroId:     null,
    },
    facturacion: {
      requiereFacturaIndividual: !!requiereFactura,
      estadoFacturacion,
      tokenAutofacturacion: generarTokenAutofacturacion(),
      datosFiscales: datosFiscales ?? null,
    },
    creadoEn: fechaSalida,
  };

  // 5. Actualizar estancia → FINALIZADA
  estancia.fechaSalida = fechaSalida;
  estancia.estado      = 'FINALIZADA';
  estancia.pagoId      = pagoId;

  // 6. Liberar cajón → DISPONIBLE (RN-03)
  const cajon = datos.cajones.find((c) => c.id === estancia.cajonId);
  if (cajon) {
    cajon.estado           = 'DISPONIBLE';
    cajon.estanciaActivaId = null;
  }

  // 7. Persistir
  datos.pagos.push(nuevoPago);
  await guardarDatos(datos);

  return nuevoPago;
}

/**
 * Crea un nuevo cajón dinámicamente (RF-11 / RN-10).
 * @param {{ pisoId: string, codigo: string, categoria: string }} payload
 * @returns {Promise<object>} Cajón creado.
 */
export async function crearCajon({ pisoId, codigo, categoria }) {
  const datos = await leerDatos();

  // Verificar que el piso exista
  const piso = datos.pisos.find((p) => p.id === pisoId);
  if (!piso) {
    const err = new Error(`El piso '${pisoId}' no existe`);
    err.codigoHttp = 404;
    throw err;
  }

  // Verificar que el código sea único
  const duplicado = datos.cajones.find((c) => c.codigo === codigo);
  if (duplicado) {
    const err = new Error(`Ya existe un cajón con el código '${codigo}'`);
    err.codigoHttp = 409;
    throw err;
  }

  // Validar categoría
  const categoriasValidas = CATEGORIAS_VALIDAS;
  if (!categoriasValidas.includes(categoria)) {
    const err = new Error(`Categoría inválida '${categoria}'. Valores permitidos: ${categoriasValidas.join(', ')}`);
    err.codigoHttp = 422;
    throw err;
  }

  const nuevoCajon = {
    id:               codigo,  // usar el código como ID legible
    pisoId,
    codigo,
    categoria,
    estado:           'DISPONIBLE',
    estanciaActivaId: null,
  };

  datos.cajones.push(nuevoCajon);
  await guardarDatos(datos);

  return nuevoCajon;
}

/**
 * Cambia el estado operativo de un cajón entre DISPONIBLE y MANTENIMIENTO.
 * Un cajón con estancia activa no puede cambiar de estado: primero debe
 * cobrarse la salida, si no la estancia quedaría sin lugar.
 *
 * @param {string} id
 * @param {string} estado
 * @returns {Promise<object>} Cajón actualizado.
 */
export async function cambiarEstadoCajon(id, estado) {
  const datos = await leerDatos();

  const cajon = datos.cajones.find((c) => c.id === id);
  if (!cajon) {
    throw errorHttp(`El cajón '${id}' no existe`, 404);
  }

  if (!ESTADOS_EDITABLES_CAJON.includes(estado)) {
    throw errorHttp(
      `Estado inválido '${estado}'. Valores permitidos: ${ESTADOS_EDITABLES_CAJON.join(', ')}`,
      422,
    );
  }

  if (cajon.estado === 'OCUPADO' || cajon.estanciaActivaId) {
    throw errorHttp(
      `El cajón ${cajon.codigo} está ocupado: cobra la salida antes de cambiar su estado.`,
      409,
    );
  }

  cajon.estado = estado;
  await guardarDatos(datos);

  return cajon;
}

/**
 * Da de baja un cajón del inventario. Se conserva el histórico de estancias
 * porque cada estancia guarda su propio código de cajón.
 *
 * @param {string} id
 * @returns {Promise<{ id: string, codigo: string }>}
 */
export async function eliminarCajon(id) {
  const datos = await leerDatos();

  const cajon = datos.cajones.find((c) => c.id === id);
  if (!cajon) {
    throw errorHttp(`El cajón '${id}' no existe`, 404);
  }

  const estanciaActiva = datos.estancias.find(
    (e) => e.cajonId === cajon.id && e.estado === 'ACTIVA',
  );
  if (cajon.estado === 'OCUPADO' || estanciaActiva) {
    throw errorHttp(
      `No se puede dar de baja el cajón ${cajon.codigo}: tiene una estancia activa.`,
      409,
    );
  }

  datos.cajones = datos.cajones.filter((c) => c.id !== id);
  await guardarDatos(datos);

  return { id: cajon.id, codigo: cajon.codigo };
}

// ---------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------

/**
 * Valida las credenciales contra los usuarios del almacén.
 *
 * IMPORTANTE: en esta entrega la contraseña se guarda en claro porque el
 * almacén es un archivo de demostración y el rol se aplica en la interfaz.
 * Antes de producción debe usarse hash + token y mover la autorización al
 * servidor (ver routes/autenticacion.js).
 *
 * Se devuelve el mismo mensaje para usuario inexistente, contraseña incorrecta
 * y cuenta dada de baja, para no revelar qué cuentas existen.
 *
 * @param {{ usuario: string, contrasena: string }} credenciales
 * @returns {Promise<object>} Usuario sin contraseña.
 */
export async function autenticar({ usuario, contrasena } = {}) {
  const identificador = String(usuario ?? '').trim().toLowerCase();
  const clave = String(contrasena ?? '');
  const datos = await leerDatos();

  const encontrado = (datos.usuarios ?? []).find(
    (u) => u.usuario.toLowerCase() === identificador,
  );

  if (!encontrado || encontrado.contrasena !== clave || encontrado.activo === false) {
    throw errorHttp('Usuario o contraseña incorrectos.', 401);
  }

  return usuarioPublico(encontrado);
}

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------

/**
 * Lista de cuentas, sin contraseñas, ordenada por nombre.
 * @returns {Promise<Array<object>>}
 */
export async function obtenerUsuarios() {
  const datos = await leerDatos();
  return (datos.usuarios ?? [])
    .map(usuarioPublico)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/**
 * Crea una cuenta de acceso.
 *
 * @param {{ nombre: string, usuario: string, contrasena: string, rol: string }} payload
 * @returns {Promise<object>} Usuario creado, sin contraseña.
 */
export async function crearUsuario({ nombre, usuario, contrasena, rol } = {}) {
  const datos = await leerDatos();

  const nombreLimpio = String(nombre ?? '').trim();
  const identificador = String(usuario ?? '').trim();

  if (nombreLimpio.length < 2) {
    throw errorHttp('El nombre debe tener al menos 2 caracteres.', 422);
  }
  if (!/^[A-Za-z0-9._-]{3,20}$/.test(identificador)) {
    throw errorHttp(
      'El usuario debe tener entre 3 y 20 caracteres: letras, números, punto, guion o guion bajo.',
      422,
    );
  }
  if (String(contrasena ?? '').length < LARGO_MINIMO_CONTRASENA) {
    throw errorHttp(
      `La contraseña debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`,
      422,
    );
  }
  if (!ROLES_VALIDOS.includes(rol)) {
    throw errorHttp(`Rol inválido '${rol}'. Valores permitidos: ${ROLES_VALIDOS.join(', ')}`, 422);
  }

  const duplicado = (datos.usuarios ?? []).find(
    (u) => u.usuario.toLowerCase() === identificador.toLowerCase(),
  );
  if (duplicado) {
    throw errorHttp(`Ya existe una cuenta con el usuario '${identificador}'.`, 409);
  }

  const nuevoUsuario = {
    id: `USR-${Date.now()}`,
    nombre: nombreLimpio,
    usuario: identificador,
    contrasena: String(contrasena),
    rol,
    activo: true,
    creadoEn: new Date().toISOString(),
  };

  datos.usuarios = [...(datos.usuarios ?? []), nuevoUsuario];
  await guardarDatos(datos);

  return usuarioPublico(nuevoUsuario);
}

/**
 * Actualiza nombre, rol, contraseña o estado de una cuenta.
 * Protege dos invariantes: nadie se da de baja a sí mismo y siempre queda al
 * menos un administrador activo.
 *
 * @param {string} id
 * @param {{ nombre?: string, rol?: string, contrasena?: string, activo?: boolean }} cambios
 * @param {string|null} [solicitanteId]
 * @returns {Promise<object>} Usuario actualizado, sin contraseña.
 */
export async function actualizarUsuario(id, cambios = {}, solicitanteId = null) {
  const datos = await leerDatos();
  const usuarios = datos.usuarios ?? [];

  const usuario = usuarios.find((u) => u.id === id);
  if (!usuario) {
    throw errorHttp(`El usuario '${id}' no existe`, 404);
  }

  const aplicar = {};

  if (cambios.nombre !== undefined) {
    const nombre = String(cambios.nombre).trim();
    if (nombre.length < 2) {
      throw errorHttp('El nombre debe tener al menos 2 caracteres.', 422);
    }
    aplicar.nombre = nombre;
  }

  if (cambios.rol !== undefined) {
    if (!ROLES_VALIDOS.includes(cambios.rol)) {
      throw errorHttp(`Rol inválido '${cambios.rol}'. Valores permitidos: ${ROLES_VALIDOS.join(', ')}`, 422);
    }
    aplicar.rol = cambios.rol;
  }

  if (cambios.contrasena !== undefined) {
    if (String(cambios.contrasena).length < LARGO_MINIMO_CONTRASENA) {
      throw errorHttp(
        `La contraseña debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`,
        422,
      );
    }
    aplicar.contrasena = String(cambios.contrasena);
  }

  if (cambios.activo !== undefined) {
    aplicar.activo = Boolean(cambios.activo);
  }

  const quedaActivo = aplicar.activo ?? usuario.activo !== false;
  const quedaAdministrador = (aplicar.rol ?? usuario.rol) === 'ADMINISTRADOR';

  if (!quedaActivo && solicitanteId && id === solicitanteId) {
    throw errorHttp('No puedes dar de baja tu propia cuenta.', 409);
  }

  const dejaDeSerAdminActivo =
    usuario.rol === 'ADMINISTRADOR' && usuario.activo !== false && (!quedaAdministrador || !quedaActivo);

  if (dejaDeSerAdminActivo) {
    const otrosAdmins = usuarios.filter(
      (u) => u.id !== id && u.rol === 'ADMINISTRADOR' && u.activo !== false,
    );
    if (otrosAdmins.length === 0) {
      throw errorHttp('Debe quedar al menos un administrador activo.', 409);
    }
  }

  Object.assign(usuario, aplicar);
  await guardarDatos(datos);

  return usuarioPublico(usuario);
}

// ---------------------------------------------------------------------------
// Tarifas y promociones
// ---------------------------------------------------------------------------

/** Ordena las promociones: activas primero, después por nombre. */
function ordenarDescuentos(descuentos = []) {
  return [...descuentos].sort((a, b) => {
    const activoA = a.activo !== false ? 0 : 1;
    const activoB = b.activo !== false ? 0 : 1;
    if (activoA !== activoB) return activoA - activoB;
    return a.nombre.localeCompare(b.nombre, 'es');
  });
}

/** Proyección pública de la política tarifaria y sus promociones. */
function tarifasPublicas(datos) {
  const config = datos.configuracionTarifas ?? {};

  return {
    tarifaBaseHora: config.tarifaBaseHora,
    cuotaFraccion15: config.cuotaFraccion15,
    tarifaNocturnaFija: config.tarifaNocturnaFija,
    inicioDiurno: config.inicioDiurno,
    finDiurno: config.finDiurno,
    actualizadoEn: config.actualizadoEn ?? null,
    descuentos: ordenarDescuentos(datos.descuentos),
  };
}

/**
 * Busca una promoción activa por id. Sin id devuelve null (sin descuento).
 * Un id explícito que no resuelve se rechaza para que una pantalla
 * desactualizada no cobre de más en silencio.
 */
function resolverDescuento(datos, descuentoId) {
  if (!descuentoId) return null;

  const descuento = (datos.descuentos ?? []).find(
    (d) => d.id === descuentoId && d.activo !== false,
  );
  if (!descuento) {
    throw errorHttp('La promoción seleccionada no está activa.', 422);
  }

  return { id: descuento.id, nombre: descuento.nombre, porcentaje: descuento.porcentaje };
}

/**
 * Política tarifaria vigente con sus promociones.
 * @returns {Promise<object>}
 */
export async function obtenerTarifas() {
  const datos = await leerDatos();
  return tarifasPublicas(datos);
}

/**
 * Actualiza la política tarifaria. Los campos omitidos conservan su valor.
 *
 * @param {{
 *   tarifaBaseHora?: number,
 *   cuotaFraccion15?: number,
 *   tarifaNocturnaFija?: number,
 *   inicioDiurno?: string,
 *   finDiurno?: string
 * }} cambios
 * @returns {Promise<object>} Política completa actualizada.
 */
export async function actualizarTarifas(cambios = {}) {
  const datos = await leerDatos();
  const actual = datos.configuracionTarifas ?? {};

  const siguiente = {
    tarifaBaseHora: numeroTarifa(
      cambios.tarifaBaseHora ?? actual.tarifaBaseHora,
      'tarifaBaseHora',
    ),
    cuotaFraccion15: numeroTarifa(
      cambios.cuotaFraccion15 ?? actual.cuotaFraccion15,
      'cuotaFraccion15',
    ),
    tarifaNocturnaFija: numeroTarifa(
      cambios.tarifaNocturnaFija ?? actual.tarifaNocturnaFija,
      'tarifaNocturnaFija',
      { permitirCero: true },
    ),
    inicioDiurno: validarHora(cambios.inicioDiurno ?? actual.inicioDiurno, 'inicioDiurno'),
    finDiurno: validarHora(cambios.finDiurno ?? actual.finDiurno, 'finDiurno'),
  };

  if (siguiente.inicioDiurno === siguiente.finDiurno) {
    throw errorHttp('La franja diurna no puede iniciar y terminar a la misma hora.', 422);
  }

  datos.configuracionTarifas = {
    ...siguiente,
    actualizadoEn: new Date().toISOString(),
  };

  await guardarDatos(datos);
  return tarifasPublicas(datos);
}

/** Valida y normaliza los campos de una promoción. */
function validarDescuento({ nombre, porcentaje, activo }, parcial = false) {
  const resultado = {};

  if (!parcial || nombre !== undefined) {
    const nombreLimpio = String(nombre ?? '').trim();
    if (nombreLimpio.length < 2 || nombreLimpio.length > 40) {
      throw errorHttp('El nombre de la promoción debe tener entre 2 y 40 caracteres.', 422);
    }
    resultado.nombre = nombreLimpio;
  }

  if (!parcial || porcentaje !== undefined) {
    const valor = Number(porcentaje);
    if (!Number.isFinite(valor) || valor <= 0 || valor > 100) {
      throw errorHttp('El descuento debe ser un porcentaje mayor que 0 y hasta 100.', 422);
    }
    resultado.porcentaje = Math.round(valor * 100) / 100;
  }

  if (activo !== undefined) {
    resultado.activo = Boolean(activo);
  }

  return resultado;
}

/**
 * Crea una promoción de descuento aplicable en caja.
 * @param {{ nombre: string, porcentaje: number }} payload
 * @returns {Promise<object>} Política tarifaria completa.
 */
export async function crearDescuento({ nombre, porcentaje } = {}) {
  const datos = await leerDatos();
  const campos = validarDescuento({ nombre, porcentaje });

  datos.descuentos = [
    ...(datos.descuentos ?? []),
    {
      id: `DESC-${Date.now()}`,
      ...campos,
      activo: true,
      creadoEn: new Date().toISOString(),
    },
  ];

  await guardarDatos(datos);
  return tarifasPublicas(datos);
}

/**
 * Actualiza o archiva una promoción existente.
 * @param {string} id
 * @param {{ nombre?: string, porcentaje?: number, activo?: boolean }} cambios
 * @returns {Promise<object>} Política tarifaria completa.
 */
export async function actualizarDescuento(id, cambios = {}) {
  const datos = await leerDatos();
  const descuentos = datos.descuentos ?? [];

  const descuento = descuentos.find((d) => d.id === id);
  if (!descuento) {
    throw errorHttp(`La promoción '${id}' no existe`, 404);
  }

  Object.assign(descuento, validarDescuento(cambios, true));
  await guardarDatos(datos);

  return tarifasPublicas(datos);
}

// ---------------------------------------------------------------------------
// Reportes
// ---------------------------------------------------------------------------

/**
 * Reporte de un día: ingresos cobrados, ocupación promedio e historial de
 * estancias que tocaron ese día. Sin fecha se usa el día en curso.
 *
 * @param {string|Date} [fecha]
 * @returns {Promise<{
 *   fecha: string,
 *   generadoEn: string,
 *   ingresos: object,
 *   ocupacion: object,
 *   estancias: Array<object>
 * }>}
 */
export async function obtenerReporteDia(fecha) {
  const datos = await leerDatos();
  const { desde, hasta } = limitesDelDia(fecha ?? new Date());
  const ahora = new Date();
  const finEfectivo = new Date(Math.min(ahora.getTime(), hasta.getTime()));

  const ingresos = resumirIngresos(datos.pagos, desde, hasta);
  const ocupacion = calcularOcupacion(
    datos.estancias,
    datos.cajones.length,
    desde,
    hasta,
    ahora,
  );

  const estanciasDelDia = datos.estancias.filter(
    (e) => minutosSolapados(e.fechaEntrada, e.fechaSalida, desde, finEfectivo) > 0,
  );

  return {
    fecha: formatearDia(desde),
    generadoEn: ahora.toISOString(),
    ingresos,
    ocupacion,
    estancias: construirHistorial(estanciasDelDia, datos.pagos),
  };
}
