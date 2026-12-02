/**
 * totp.js (frontend)
 * Utilidades para el flujo de authenticator (RNF-08).
 */

/**
 * Construye la URI estándar otpauth:// que escanean Microsoft y Google
 * Authenticator. Es la misma que genera el backend; se usa como respaldo
 * cuando la respuesta de creación trae el secreto pero no la URI.
 *
 * @param {string} usuario - Identificador de la cuenta.
 * @param {string} secretoTotp - Clave Base32.
 * @returns {string|undefined} URI otpauth, o undefined si falta material.
 */
export function construirOtpauthUri(usuario, secretoTotp) {
  if (!usuario || !secretoTotp) return undefined;
  const etiqueta = encodeURIComponent(`ParkControl:${usuario}`);
  return `otpauth://totp/${etiqueta}?secret=${secretoTotp}&issuer=ParkControl&algorithm=SHA1&digits=6&period=30`;
}
