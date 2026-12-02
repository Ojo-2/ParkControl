/**
 * seguridad.js
 * Hash de contraseñas con scrypt (node:crypto) + salt aleatoria (RNF-04).
 *
 * Formato almacenado en el usuario:
 *   passwordHash: { salt: '<hex 16 bytes>', hash: '<hex 64 bytes>' }
 *
 * La verificación usa timingSafeEqual para no filtrar información por
 * tiempos de comparación.
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const LARGO_SAL = 16;
const LARGO_DERIVADO = 64;

/**
 * Deriva el hash scrypt de una contraseña con una sal aleatoria.
 * @param {string} contrasena
 * @returns {{ salt: string, hash: string }} Ambos en hexadecimal.
 */
export function hashContrasena(contrasena) {
  const salt = randomBytes(LARGO_SAL);
  const derivado = scryptSync(String(contrasena), salt, LARGO_DERIVADO);
  return { salt: salt.toString('hex'), hash: derivado.toString('hex') };
}

/**
 * Verifica una contraseña contra el hash almacenado.
 * @param {string} contrasena
 * @param {{ salt: string, hash: string }|null|undefined} passwordHash
 * @returns {boolean}
 */
export function verificarContrasena(contrasena, passwordHash) {
  if (!passwordHash?.salt || !passwordHash?.hash) return false;

  let derivado;
  let esperado;
  try {
    const salt = Buffer.from(passwordHash.salt, 'hex');
    esperado = Buffer.from(passwordHash.hash, 'hex');
    derivado = scryptSync(String(contrasena), salt, LARGO_DERIVADO);
  } catch {
    return false;
  }

  if (esperado.length !== derivado.length) return false;

  // Comparación en tiempo constante entre los bytes derivados.
  return timingSafeEqual(derivado, esperado);
}
