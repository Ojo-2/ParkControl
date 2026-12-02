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
  validarSuscripcionActiva,
}                                       from '../core/reglasNegocio.js';
import {
  generarSecretoTotp,
  construirUriTotp,
  verificarTotp,
}                                       from '../core/totp.js';
import { hashContrasena, verificarContrasena } from '../core/seguridad.js';
import {
  calcularOcupacion,
  construirHistorial,
  limitesDelDia,
  minutosSolapados,
  resumirIngresos,
  resumirSuscripciones,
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

/** Copia del usuario sin material sensible: nunca sale del servidor.
 *  El secreto TOTP y el hash de la contraseña solo se exponen en el
 *  momento de la creación (para configurar el authenticator). */
function usuarioPublico(usuario) {
  const { contrasena: _c, secretoTotp: _s, passwordHash: _h, ...publico } = usuario;
  return publico;
}

/** Respuesta de creación: el usuario público más el material TOTP que el
 *  frontend necesita para mostrar el QR una única vez. */
function usuarioConTotp(usuario) {
  return {
    ...usuarioPublico(usuario),
    secretoTotp: usuario.secretoTotp,
    otpauthUri:  construirUriTotp(usuario.usuario, usuario.secretoTotp),
  };
}

/** Registra un evento en la bitácora de auditoría (en el propio almacén). */
function registrarAuditoria(datos, tipo, usuario, detalle) {
  datos.auditoria = [
    ...(datos.auditoria ?? []),
    {
      id:        `AUD-${Date.now()}-${Math.floor(Math.random() * 1e4)}`,
      tipo,
      usuarioId: usuario?.id ?? null,
      usuario:   usuario?.usuario ?? null,
      detalle,
      creadoEn:  new Date().toISOString(),
    },
  ];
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
 * Retorna pisos con cajones enriquecidos: si el cajón está OCUPADO agrega
 * la placa del vehículo estacionado (campo `placaActual`).
 * @returns {Promise<{ pisos: Array, cajones: Array }>}
 */
export async function obtenerEstadoMatriz() {
  const { pisos, cajones, estancias } = await leerDatos();

  // Construir mapa rápido estanciaId → placa
  const placaPorEstancia = {};
  for (const e of estancias ?? []) {
    if (e.estado === 'ACTIVA') placaPorEstancia[e.id] = e.placa;
  }

  const cajonesEnriquecidos = cajones.map((c) => ({
    ...c,
    placaActual: c.estanciaActivaId ? (placaPorEstancia[c.estanciaActivaId] ?? null) : null,
  }));

  return { pisos, cajones: cajonesEnriquecidos };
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

  const descuento  = resolverDescuento(datos, descuentoId, estancia.tipoVehiculo);
  const ahora      = new Date().toISOString();

  // RN-06: suscripción activa → cotización en $0
  const { activa: esAbonado, suscripcion } = validarSuscripcionActiva(
    placaNorm,
    datos.suscripciones ?? [],
  );

  const cotizacion = esAbonado
    ? { minutosTotales: 0, horasDiurnas: 0, fraccionesDiurnas: 0, horasNocturnas: 0,
        factorVehiculo: 1, montoSinDescuento: 0, descuentoPorcentaje: 100,
        descuentoMonto: 0, montoTotal: 0, subtotal: 0, iva: 0 }
    : calcularTarifa(
        { fechaEntrada: estancia.fechaEntrada, fechaSalida: ahora, tipoVehiculo: estancia.tipoVehiculo },
        datos.configuracionTarifas,
        descuento?.porcentaje ?? 0,
      );

  return { estancia, cotizacion, descuento, suscripcion: suscripcion ?? null, esAbonado };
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
  const descuento = resolverDescuento(datos, descuentoId, estancia.tipoVehiculo);
  const fechaSalida = new Date().toISOString();

  // RN-06: suscripción activa → cobro $0.00
  const { activa: esAbonado, suscripcion } = validarSuscripcionActiva(
    estancia.placa,
    datos.suscripciones ?? [],
  );

  const tarifa = esAbonado
    ? { minutosTotales: 0, horasDiurnas: 0, fraccionesDiurnas: 0, horasNocturnas: 0,
        factorVehiculo: 1, montoSinDescuento: 0, descuentoPorcentaje: 100,
        descuentoMonto: 0, montoTotal: 0, subtotal: 0, iva: 0 }
    : calcularTarifa(
        { fechaEntrada: estancia.fechaEntrada, fechaSalida, tipoVehiculo: estancia.tipoVehiculo },
        datos.configuracionTarifas,
        descuento?.porcentaje ?? 0,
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
      suscripcion: esAbonado
        ? { id: suscripcion.id, titular: suscripcion.nombre, placa: suscripcion.placa,
            etiqueta: 'Abonado / Suscripción Vigente', vencimiento: suscripcion.fechaVencimiento }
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

  // RN-INF: máximo 50 cajones por piso
  const cajonesDePiso = datos.cajones.filter((c) => c.pisoId === pisoId);
  if (cajonesDePiso.length >= 50) {
    throw errorHttp(
      `El piso '${piso.nombre}' ya tiene 50 cajones, que es el máximo permitido por nivel.`,
      422,
    );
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
 * La contraseña se verifica contra el hash scrypt (RNF-04); las cuentas
 * antiguas con texto plano se migran al hash en el primer login exitoso.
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

  if (!encontrado || encontrado.activo === false) {
    throw errorHttp('Usuario o contraseña incorrectos.', 401);
  }

  let valido = verificarContrasena(clave, encontrado.passwordHash);

  // Migración: cuentas creadas antes del hashing (texto plano).
  if (!valido && encontrado.contrasena !== undefined) {
    valido = encontrado.contrasena === clave;
    if (valido) {
      encontrado.passwordHash = hashContrasena(clave);
      delete encontrado.contrasena;
      await guardarDatos(datos);
    }
  }

  if (!valido) {
    throw errorHttp('Usuario o contraseña incorrectos.', 401);
  }

  return usuarioPublico(encontrado);
}

// ---------------------------------------------------------------------------
// Configuración inicial (First-Run Setup)
// ---------------------------------------------------------------------------

/**
 * Verifica si ya existe al menos un usuario con rol ADMINISTRADOR.
 * Esta consulta es pública: se usa antes de que haya cualquier sesión.
 *
 * @returns {Promise<{ requiereConfiguracion: boolean }>}
 */
export async function verificarEstadoInicial() {
  const datos = await leerDatos();
  const tieneAdmin = (datos.usuarios ?? []).some(
    (u) => u.rol === 'ADMINISTRADOR' && u.activo !== false,
  );
  return { requiereConfiguracion: !tieneAdmin };
}

/**
 * Registra el primer administrador del sistema.
 * Solo tiene efecto si aún no existe ningún usuario con rol ADMINISTRADOR;
 * en caso contrario lanza 403 para impedir el acceso desde pantallas antiguas.
 *
 * Usa exactamente el mismo mecanismo de almacenamiento que `crearUsuario`
 * (contraseña en texto plano, coherente con la capa de autenticación actual).
 *
 * @param {{ nombre: string, usuario: string, contrasena: string }} payload
 * @returns {Promise<object>} Usuario creado, sin contraseña.
 */
export async function registrarAdminInicial({ nombre, usuario, contrasena } = {}) {
  const datos = await leerDatos();

  // Guardia de servidor: rechazar si ya existe un admin, independientemente
  // de lo que el cliente piense que sabe.
  const yaExisteAdmin = (datos.usuarios ?? []).some(
    (u) => u.rol === 'ADMINISTRADOR' && u.activo !== false,
  );
  if (yaExisteAdmin) {
    throw errorHttp('El administrador inicial ya fue configurado.', 403);
  }

  // Validaciones idénticas a crearUsuario, sin el campo rol (siempre ADMINISTRADOR).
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

  const duplicado = (datos.usuarios ?? []).find(
    (u) => u.usuario.toLowerCase() === identificador.toLowerCase(),
  );
  if (duplicado) {
    throw errorHttp(`Ya existe una cuenta con el usuario '${identificador}'.`, 409);
  }

  const nuevoAdmin = {
    id: `USR-${Date.now()}-${Math.floor(Math.random() * 1e4)}`,
    nombre: nombreLimpio,
    usuario: identificador,
    // RNF-04: hash scrypt + salt; nunca texto plano.
    passwordHash: hashContrasena(contrasena),
    // Recuperación de contraseña (RNF-08): secreto para el authenticator.
    secretoTotp: generarSecretoTotp(20),
    rol: 'ADMINISTRADOR',
    activo: true,
    creadoEn: new Date().toISOString(),
  };

  datos.usuarios = [...(datos.usuarios ?? []), nuevoAdmin];
  registrarAuditoria(datos, 'CREACION_USUARIO', nuevoAdmin,
    'Administrador inicial registrado con autenticador TOTP.');
  await guardarDatos(datos);

  // La URI y el secreto se devuelven una única vez para configurar
  // Microsoft/Google Authenticator; luego nunca salen del servidor.
  return usuarioConTotp(nuevoAdmin);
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
    id: `USR-${Date.now()}-${Math.floor(Math.random() * 1e4)}`,
    nombre: nombreLimpio,
    usuario: identificador,
    // RNF-04: hash scrypt + salt; nunca texto plano.
    passwordHash: hashContrasena(contrasena),
    // Recuperación de contraseña (RNF-08): secreto para el authenticator.
    secretoTotp: generarSecretoTotp(20),
    rol,
    activo: true,
    creadoEn: new Date().toISOString(),
  };

  datos.usuarios = [...(datos.usuarios ?? []), nuevoUsuario];
  registrarAuditoria(datos, 'CREACION_USUARIO', nuevoUsuario,
    `Cuenta creada con rol ${rol} y autenticador TOTP.`);
  await guardarDatos(datos);

  return usuarioConTotp(nuevoUsuario);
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
    aplicar.passwordHash = hashContrasena(cambios.contrasena);
    // Si la cuenta aún conservaba texto plano, ya no hace falta.
    aplicar.contrasena = undefined;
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

/**
 * Recupera el acceso usando el código TOTP del authenticator (RNF-08).
 * Verifica el código de 6 dígitos contra el secreto de la cuenta (con
 * tolerancia de ±1 ventana), valida la nueva contraseña, la almacena
 * como hash scrypt y registra el cambio en la bitácora de auditoría.
 *
 * @param {{ usuario: string, codigoTotp: string, nuevaContrasena: string }} payload
 * @returns {Promise<object>} Usuario actualizado (sin material sensible).
 */
export async function recuperarContrasenaTotp({ usuario, codigoTotp, nuevaContrasena } = {}) {
  const identificador = String(usuario ?? '').trim().toLowerCase();
  const codigo = String(codigoTotp ?? '').replace(/\s+/g, '');

  const datos = await leerDatos();
  const cuenta = (datos.usuarios ?? []).find(
    (u) => u.usuario.toLowerCase() === identificador,
  );

  if (!cuenta) {
    throw errorHttp(`No existe una cuenta con el usuario '${identificador}'.`, 404);
  }
  if (cuenta.activo === false) {
    throw errorHttp('La cuenta está inactiva. Contacta a un administrador.', 403);
  }
  if (!cuenta.secretoTotp) {
    throw errorHttp('La cuenta no tiene autenticador configurado; no se puede recuperar.', 409);
  }
  if (!/^\d{6}$/.test(codigo)) {
    throw errorHttp('El código del autenticador debe tener 6 dígitos.', 422);
  }
  if (!verificarTotp(cuenta.secretoTotp, codigo)) {
    throw errorHttp('Código de autenticador incorrecto o expirado. Inténtalo de nuevo.', 401);
  }
  if (String(nuevaContrasena ?? '').length < LARGO_MINIMO_CONTRASENA) {
    throw errorHttp(
      `La nueva contraseña debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`,
      422,
    );
  }

  cuenta.passwordHash = hashContrasena(nuevaContrasena);
  delete cuenta.contrasena; // por si la cuenta aún migraba en texto plano
  registrarAuditoria(datos, 'RECUPERACION_CONTRASENA', cuenta,
    'Contraseña restablecida verificando código TOTP del autenticador.');
  await guardarDatos(datos);

  return usuarioPublico(cuenta);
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
    tarifaMoto: config.tarifaMoto ?? null,
    inicioDiurno: config.inicioDiurno,
    finDiurno: config.finDiurno,
    precioSuscripcionMensual:    config.precioSuscripcionMensual    ?? null,
    precioSuscripcionTrimestral: config.precioSuscripcionTrimestral ?? null,
    precioSuscripcionAnual:      config.precioSuscripcionAnual      ?? null,
    actualizadoEn: config.actualizadoEn ?? null,
    descuentos: ordenarDescuentos(datos.descuentos),
  };
}

/**
 * Busca una promoción activa por id. Sin id devuelve null (sin descuento).
 * Un id explícito que no resuelve se rechaza para que una pantalla
 * desactualizada no cobre de más en silencio.
 *
 * RN-12: una promoción puede restringirse por tipo de vehículo con
 * `tipoVehiculoAplicable` (p.ej. 'MOTOCICLETA'). Si está definida, la
 * promoción NO se puede aplicar a un vehículo con otro tipo registrado:
 * en particular, una promoción para motos nunca se aplica a un automóvil
 * (`tipoVehiculo` 'AUTOMOVIL', tal como se registró la estancia).
 *
 * @param {object} datos
 * @param {string|null|undefined} descuentoId
 * @param {string|null|undefined} tipoVehiculo - Tipo registrado en la estancia.
 */
function resolverDescuento(datos, descuentoId, tipoVehiculo = null) {
  if (!descuentoId) return null;

  const descuento = (datos.descuentos ?? []).find(
    (d) => d.id === descuentoId && d.activo !== false,
  );
  if (!descuento) {
    throw errorHttp('La promoción seleccionada no está activa.', 422);
  }

  const tipoAplicable = descuento.tipoVehiculoAplicable ?? null;
  if (tipoAplicable) {
    const tipoRegistrado = String(tipoVehiculo ?? '').trim().toUpperCase();
    if (tipoRegistrado !== String(tipoAplicable).trim().toUpperCase()) {
      throw errorHttp(
        `La promoción '${descuento.nombre}' solo se puede aplicar a vehículos registrados como ${tipoAplicable}; no se puede aplicar a ${tipoRegistrado || 'tipo no registrado'}.`,
        422,
      );
    }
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
 *   tarifaMoto?: number,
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

  // RN-12: tarifa para motos (MOTOCICLETA paga menos). Opcional: si no se
  // define, las motos pagan el factor 0.6 sobre tarifaBaseHora. NO es una
  // promoción y nunca se aplica a un automóvil registrado como AUTOMOVIL.
  if ((cambios.tarifaMoto !== undefined && cambios.tarifaMoto !== null) || actual.tarifaMoto !== undefined) {
    siguiente.tarifaMoto = numeroTarifa(
      cambios.tarifaMoto ?? actual.tarifaMoto,
      'tarifaMoto',
      { permitirCero: true },
    );
  }

  // Precios configurables de planes de suscripción
  for (const campo of ['precioSuscripcionMensual', 'precioSuscripcionTrimestral', 'precioSuscripcionAnual']) {
    if (cambios[campo] !== undefined && cambios[campo] !== null) {
      siguiente[campo] = numeroTarifa(cambios[campo], campo, { permitirCero: true });
    } else if (actual[campo] !== undefined) {
      siguiente[campo] = actual[campo];
    }
  }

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

// Tipos de vehículo registrados válidos (RN-12)
const TIPOS_VEHICULO_PROMO = ['AUTOMOVIL', 'MOTOCICLETA', 'SUV'];

/** Valida y normaliza los campos de una promoción. */
function validarDescuento({ nombre, porcentaje, activo, tipoVehiculoAplicable }, parcial = false) {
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

  // RN-12: restricción opcional por tipo de vehículo registrado.
  // null / '' / ausente = aplicable a cualquier tipo.
  if (tipoVehiculoAplicable !== undefined) {
    if (tipoVehiculoAplicable === null || String(tipoVehiculoAplicable).trim() === '') {
      resultado.tipoVehiculoAplicable = null;
    } else {
      const tipo = String(tipoVehiculoAplicable).trim().toUpperCase();
      if (!TIPOS_VEHICULO_PROMO.includes(tipo)) {
        throw errorHttp(
          `tipoVehiculoAplicable debe ser uno de: ${TIPOS_VEHICULO_PROMO.join(', ')} (o vacío para cualquier tipo).`,
          422,
        );
      }
      resultado.tipoVehiculoAplicable = tipo;
    }
  }

  return resultado;
}

/**
 * Crea una promoción de descuento aplicable en caja.
 * @param {{ nombre: string, porcentaje: number, tipoVehiculoAplicable?: string|null }} payload
 * @returns {Promise<object>} Política tarifaria completa.
 */
export async function crearDescuento({ nombre, porcentaje, tipoVehiculoAplicable } = {}) {
  const datos = await leerDatos();
  const campos = validarDescuento({ nombre, porcentaje, tipoVehiculoAplicable });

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
 * @param {{ nombre?: string, porcentaje?: number, activo?: boolean, tipoVehiculoAplicable?: string|null }} cambios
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

  const ingresosEstancias = resumirIngresos(datos.pagos, desde, hasta);
  const resumenSubs       = resumirSuscripciones(datos.suscripciones, desde, hasta);

  // Los cobros de suscripciones se integran a los ingresos del día:
  // el total y el desglose por método suman ambos orígenes, y el bloque
  // `suscripciones` conserva el detalle propio (ventas y montos).
  const centavos = (n) => Math.round(n * 100) / 100;
  const ingresos = {
    ...ingresosEstancias,
    total: centavos(ingresosEstancias.total + resumenSubs.total),
    porMetodo: Object.fromEntries(
      Object.entries(ingresosEstancias.porMetodo).map(([metodo, datos]) => [
        metodo,
        {
          ...datos,
          total: centavos(datos.total + (resumenSubs.porMetodo[metodo]?.total ?? 0)),
        },
      ]),
    ),
    suscripciones: resumenSubs,
  };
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

  // Cobros de suscripciones registrados en el día (para la tabla del reporte)
  const suscripcionesDelDia = (datos.suscripciones ?? [])
    .filter((s) => {
      const fecha = new Date(s.creadoEn ?? s.fechaInicio);
      if (Number.isNaN(fecha.getTime()) || s.montoPagado == null) return false;
      return fecha >= desde && fecha <= hasta;
    })
    .map(suscripcionPublica);

  return {
    fecha: formatearDia(desde),
    generadoEn: ahora.toISOString(),
    ingresos,
    ocupacion,
    estancias: construirHistorial(estanciasDelDia, datos.pagos),
    suscripciones: suscripcionesDelDia,
  };
}

// ===========================================================================
// Infraestructura dinámica — Pisos (RF-11 / RN-10)
// ===========================================================================

/**
 * Lista todos los pisos con su estado.
 * @returns {Promise<Array>}
 */
export async function obtenerPisos() {
  const { pisos } = await leerDatos();
  return pisos ?? [];
}

/**
 * Crea un nuevo nivel/piso en la infraestructura.
 * Límite: máximo 10 pisos en total.
 *
 * @param {{ nombre: string }} payload
 * @returns {Promise<object>} Piso creado.
 */
export async function crearPiso({ nombre }) {
  const datos = await leerDatos();
  const pisos = datos.pisos ?? [];

  // RN-INF: máximo 10 pisos
  if (pisos.length >= 10) {
    throw errorHttp('Se ha alcanzado el límite de 10 pisos. No se pueden crear más niveles.', 422);
  }

  const nombreLimpio = String(nombre ?? '').trim();
  if (nombreLimpio.length < 2) {
    throw errorHttp('El nombre del piso debe tener al menos 2 caracteres.', 422);
  }

  const duplicado = pisos.find(
    (p) => p.nombre.toLowerCase() === nombreLimpio.toLowerCase(),
  );
  if (duplicado) {
    throw errorHttp(`Ya existe un piso con el nombre '${nombreLimpio}'.`, 409);
  }

  const id = `PISO-${Date.now()}`;
  const nuevoPiso = { id, nombre: nombreLimpio, estado: 'ACTIVO' };

  datos.pisos = [...pisos, nuevoPiso];
  await guardarDatos(datos);

  return nuevoPiso;
}

// ===========================================================================
// Suscripciones (RF-05 / RF-06)
// ===========================================================================

/**
 * Proyección pública de una suscripción (nunca expone campos internos).
 */
function suscripcionPublica(s) {
  return {
    id:               s.id,
    nombre:           s.nombre,
    telefono:         s.telefono ?? null,
    placa:            s.placa,
    tipoVehiculo:     s.tipoVehiculo ?? null,
    tipoPlan:         s.tipoPlan,
    cantidadPeriodos: s.cantidadPeriodos ?? null,
    montoPagado:      s.montoPagado ?? null,
    metodoCobro:      s.metodoCobro ?? null,
    fechaInicio:      s.fechaInicio,
    fechaVencimiento: s.fechaVencimiento,
    activa:           s.activa !== false,
    creadoEn:         s.creadoEn,
  };
}

/**
 * Verifica si la fecha de vencimiento es una ISO date válida y futura/presente.
 */
function validarFechaISO(valor, etiqueta) {
  const str = String(valor ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(str)) {
    throw errorHttp(`El campo ${etiqueta} debe ser una fecha ISO (YYYY-MM-DD).`, 422);
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) {
    throw errorHttp(`El campo ${etiqueta} no es una fecha válida.`, 422);
  }
  return d.toISOString();
}

/**
 * Lista todas las suscripciones del sistema.
 * @param {{ soloActivas?: boolean }} [opciones]
 * @returns {Promise<Array>}
 */
export async function obtenerSuscripciones({ soloActivas = false } = {}) {
  const datos = await leerDatos();
  const lista = (datos.suscripciones ?? []).map(suscripcionPublica);
  if (soloActivas) {
    const hoy = new Date();
    return lista.filter(
      (s) => s.activa && new Date(s.fechaVencimiento) >= hoy,
    );
  }
  return lista;
}

/**
 * Busca la suscripción activa para una placa (para badge en caja).
 * @param {string} placa
 * @returns {Promise<object|null>}
 */
export async function buscarSuscripcionPorPlaca(placa) {
  const placaNorm = normalizarPlaca(placa);
  const datos     = await leerDatos();
  const hoy       = new Date();
  const s = (datos.suscripciones ?? []).find(
    (s) => s.placa === placaNorm && s.activa !== false && new Date(s.fechaVencimiento) >= hoy,
  );
  return s ? suscripcionPublica(s) : null;
}

/**
 * Crea una nueva suscripción.
 * @param {{ nombre, telefono?, placa, tipoPlan, fechaInicio, fechaVencimiento }} payload
 * @returns {Promise<object>}
 */
export async function crearSuscripcion({
  nombre, telefono, placa, tipoVehiculo,
  tipoPlan, cantidadPeriodos,
  fechaInicio, fechaVencimiento,
  montoPagado, metodoCobro,
}) {
  const datos = await leerDatos();

  const nombreLimpio = String(nombre ?? '').trim();
  if (nombreLimpio.length < 2) throw errorHttp('El nombre debe tener al menos 2 caracteres.', 422);

  const placaNorm = normalizarPlaca(placa);
  const planesValidos = ['MENSUAL', 'TRIMESTRAL', 'ANUAL'];
  if (!planesValidos.includes(tipoPlan)) {
    throw errorHttp(`tipoPlan inválido. Opciones: ${planesValidos.join(', ')}`, 422);
  }

  // Validar tipoVehiculo (opcional pero debe ser válido si viene)
  const tiposValidos = ['AUTOMOVIL', 'SUV', 'MOTOCICLETA'];
  const tipoNorm = tipoVehiculo ? String(tipoVehiculo).trim().toUpperCase() : null;
  if (tipoNorm && !tiposValidos.includes(tipoNorm)) {
    throw errorHttp(`tipoVehiculo inválido. Opciones: ${tiposValidos.join(', ')}`, 422);
  }

  // Validar que la fecha de inicio no sea pasada.
  // Comparamos solo la parte YYYY-MM-DD para ser independientes de zona horaria:
  // si el cliente envía "2026-12-01T12:00:00", toISOString().slice(0,10) = "2026-12-01"
  const hoy = new Date();
  const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const isoInicio = validarFechaISO(fechaInicio, 'fechaInicio');
  const inicioStr = new Date(isoInicio).toISOString().slice(0, 10);
  if (inicioStr < hoyStr) {
    throw errorHttp('La fecha de inicio no puede ser anterior a hoy.', 422);
  }

  const isoVencimiento = validarFechaISO(fechaVencimiento, 'fechaVencimiento');
  if (new Date(isoVencimiento) <= new Date(isoInicio)) {
    throw errorHttp('La fecha de vencimiento debe ser posterior a la fecha de inicio.', 422);
  }

  // Validar monto y método de cobro
  const montoNum = montoPagado !== undefined && montoPagado !== null ? Number(montoPagado) : null;
  if (montoNum !== null && (!Number.isFinite(montoNum) || montoNum < 0)) {
    throw errorHttp('El monto pagado debe ser un número mayor o igual a 0.', 422);
  }
  const metodosValidos = ['EFECTIVO', 'TARJETA'];
  const metodoNorm = metodoCobro ? String(metodoCobro).trim().toUpperCase() : null;
  if (metodoNorm && !metodosValidos.includes(metodoNorm)) {
    throw errorHttp(`metodoCobro inválido. Opciones: ${metodosValidos.join(', ')}`, 422);
  }

  const nueva = {
    id:               `SUB-${Date.now()}`,
    nombre:           nombreLimpio,
    telefono:         telefono ? String(telefono).trim() : null,
    placa:            placaNorm,
    tipoVehiculo:     tipoNorm,
    tipoPlan,
    cantidadPeriodos: cantidadPeriodos ? Number(cantidadPeriodos) : null,
    montoPagado:      montoNum,
    metodoCobro:      metodoNorm,
    fechaInicio:      isoInicio,
    fechaVencimiento: isoVencimiento,
    activa:           true,
    creadoEn:         new Date().toISOString(),
  };

  datos.suscripciones = [...(datos.suscripciones ?? []), nueva];
  await guardarDatos(datos);
  return suscripcionPublica(nueva);
}

// ---------------------------------------------------------------------------
// Cierre de Caja / Arqueo de Turno
// ---------------------------------------------------------------------------

/**
 * Calcula el resumen del turno activo para el arqueo de caja.
 * El turno empieza en la fecha `desde` (ISO) si se proporciona,
 * o toma todas las estancias/pagos del día en curso.
 *
 * @param {string|null} [desde] - ISO timestamp de inicio de turno (opcional).
 * @returns {Promise<object>}
 */
export async function calcularArqueoCaja(desde) {
  const datos = await leerDatos();
  const ahora  = new Date();

  const inicio = desde ? new Date(desde) : (() => {
    const d = new Date(ahora);
    d.setHours(0, 0, 0, 0);
    return d;
  })();

  // Pagos realizados en el turno
  const pagosDelTurno = (datos.pagos ?? []).filter(
    (p) => new Date(p.creadoEn) >= inicio,
  );

  // Entradas registradas en el turno
  const entradasDelTurno = (datos.estancias ?? []).filter(
    (e) => new Date(e.fechaEntrada) >= inicio,
  );

  // Desglose por método
  const porMetodo = { EFECTIVO: { pagos: 0, total: 0 }, TARJETA: { pagos: 0, total: 0 } };
  let totalAcumulado = 0;

  for (const pago of pagosDelTurno) {
    const metodo = pago.detallesPago?.metodoPago ?? 'EFECTIVO';
    const monto  = pago.cobro?.montoTotal ?? 0;
    if (porMetodo[metodo]) {
      porMetodo[metodo].pagos++;
      porMetodo[metodo].total = Math.round((porMetodo[metodo].total + monto) * 100) / 100;
    }
    totalAcumulado = Math.round((totalAcumulado + monto) * 100) / 100;
  }

  // Cobros de suscripciones registrados en el turno: también entran a caja
  const subsDelTurno = (datos.suscripciones ?? []).filter((s) => {
    const fecha = new Date(s.creadoEn ?? s.fechaInicio);
    return !Number.isNaN(fecha.getTime()) && fecha >= inicio && s.montoPagado != null;
  });

  const porMetodoSubs = { EFECTIVO: { total: 0, ventas: 0 }, TARJETA: { total: 0, ventas: 0 } };
  let totalSubs = 0;
  for (const sub of subsDelTurno) {
    const metodo = sub.metodoCobro === 'TARJETA' ? 'TARJETA' : 'EFECTIVO';
    const monto  = Number(sub.montoPagado) || 0;
    porMetodoSubs[metodo].total = Math.round((porMetodoSubs[metodo].total + monto) * 100) / 100;
    porMetodoSubs[metodo].ventas += 1;
    porMetodo[metodo].total       = Math.round((porMetodo[metodo].total + monto) * 100) / 100;
    totalSubs     = Math.round((totalSubs + monto) * 100) / 100;
    totalAcumulado = Math.round((totalAcumulado + monto) * 100) / 100;
  }

  return {
    generadoEn:        ahora.toISOString(),
    inicioTurno:       inicio.toISOString(),
    totalEntradas:     entradasDelTurno.length,
    totalCobros:       pagosDelTurno.length,
    montoAcumulado:    totalAcumulado,
    porMetodo,
    suscripciones:     {
      total:   totalSubs,
      ventas:  subsDelTurno.length,
      porMetodo: porMetodoSubs,
      lista:   subsDelTurno.map(suscripcionPublica),
    },
    pagos:             pagosDelTurno,
  };
}
