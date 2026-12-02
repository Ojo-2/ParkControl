/**
 * totp.js
 * Generación y verificación de códigos TOTP (RFC 6238) compatibles con
 * Microsoft Authenticator y Google Authenticator.
 *
 * Implementado exclusivamente con el módulo nativo `node:crypto`:
 *   - HMAC-SHA1 sobre un contador de 30 segundos (paso estándar).
 *   - Códigos de 6 dígitos con truncado dinámico (RFC 4226).
 *   - Tolerancia de ±1 ventana para absorber desajustes de reloj.
 *
 * Este módulo es puro: no toca Express, archivos ni red.
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// ---------------------------------------------------------------------------
// Codificación Base32 (RFC 4648), el alfabeto que esperan los authenticators
// ---------------------------------------------------------------------------

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Codifica un Buffer a Base32 sin relleno (así lo muestran las apps). */
function base32Codificar(buffer) {
  let bits = 0;
  let valor = 0;
  let salida = '';

  for (const byte of buffer) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO_BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    salida += ALFABETO_BASE32[(valor << (5 - bits)) & 31];
  }
  return salida;
}

/** Decodifica una cadena Base32 (con o sin relleno) a Buffer. */
export function base32Decodificar(texto) {
  const limpio = String(texto ?? '')
    .toUpperCase()
    .replace(/=+$/, '')
    .replace(/\s+/g, '');

  let bits = 0;
  let valor = 0;
  const bytes = [];

  for (const caracter of limpio) {
    const indice = ALFABETO_BASE32.indexOf(caracter);
    if (indice === -1) {
      throw new Error(`Carácter Base32 inválido: '${caracter}'`);
    }
    valor = (valor << 5) | indice;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// ---------------------------------------------------------------------------
// Generación del secreto y de la URI estándar otpauth://
// ---------------------------------------------------------------------------

/**
 * Genera un secreto aleatorio codificado en Base32.
 * 20 bytes → 32 caracteres Base32 (mismo largo que el que muestra
 * Google Authenticator al configurar una cuenta manualmente).
 *
 * @param {number} [bytes=20] - Entropía en bytes (16 o 20).
 * @returns {string} Secreto Base32 sin relleno.
 */
export function generarSecretoTotp(bytes = 20) {
  return base32Codificar(randomBytes(bytes));
}

/**
 * Construye la URI estándar que escanean Microsoft/Google Authenticator:
 * otpauth://totp/ParkControl:<usuario>?secret=<secreto>&issuer=ParkControl
 *
 * @param {string} usuario - Identificador de la cuenta (etiqueta visible).
 * @param {string} secreto - Secreto Base32.
 * @returns {string} URI otpauth lista para renderizar como QR.
 */
export function construirUriTotp(usuario, secreto) {
  const etiqueta = encodeURIComponent(`ParkControl:${usuario}`);
  const params = new URLSearchParams({
    secret: secreto,
    issuer: 'ParkControl',
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${etiqueta}?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Verificación
// ---------------------------------------------------------------------------

/** Código HOTP de 6 dígitos para un contador dado (RFC 4226). */
function codigoEnContador(clave, contador, algoritmo, digitos) {
  const buffer = Buffer.alloc(8);
  // Máscara de 64 bits: un contador negativo (ventana -1 en el arranque)
  // no debe romper writeBigUInt64BE.
  buffer.writeBigUInt64BE(BigInt(contador) & 0xffffffffffffffffn);

  const hmac = createHmac(algoritmo, clave).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binario =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];

  return String(binario % 10 ** digitos).padStart(digitos, '0');
}

/** Comparación en tiempo constante entre dos códigos de la misma longitud. */
function comparacionSegura(esperado, recibido) {
  const a = Buffer.from(esperado, 'utf8');
  const b = Buffer.from(recibido, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Verifica un código TOTP de 6 dígitos contra el secreto de la cuenta.
 * Acepta el paso actual y una ventana de ±1 (30 s antes / después) para
 * tolerar desajustes de reloj entre el teléfono y el servidor.
 *
 * @param {string} secreto - Secreto Base32 almacenado en el usuario.
 * @param {string} codigo - Código de 6 dígitos capturado.
 * @param {{ ventana?: number, ahora?: number }} [opciones]
 * @returns {boolean}
 */
export function verificarTotp(secreto, codigo, { ventana = 1, ahora = Date.now() } = {}) {
  if (!secreto || !codigo) return false;

  const limpio = String(codigo).replace(/\s+/g, '');
  if (!/^\d{6}$/.test(limpio)) return false;

  let clave;
  try {
    clave = base32Decodificar(secreto);
  } catch {
    return false;
  }

  const contador = Math.floor(ahora / 1000 / 30);
  for (let desface = -ventana; desface <= ventana; desface++) {
    if (comparacionSegura(codigoEnContador(clave, contador + desface, 'sha1', 6), limpio)) {
      return true;
    }
  }
  return false;
}
