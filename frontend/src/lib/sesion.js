/**
 * sesion.js
 * Persistencia de la sesión en sessionStorage.
 *
 * La sesión vive lo que la pestaña: al cerrar el navegador se pierde. El rol
 * se aplica en la interfaz; el backend todavía no emite token (ver
 * backend/src/routes/autenticacion.js).
 */

const CLAVE = 'parkcontrol.sesion';
const ROLES = ['CAJERO', 'ADMINISTRADOR'];

function disponible() {
  return typeof window !== 'undefined' && Boolean(window.sessionStorage);
}

/** Sesión guardada, o null si no existe o está corrupta. */
export function leerSesion() {
  if (!disponible()) return null;

  try {
    const bruto = window.sessionStorage.getItem(CLAVE);
    if (!bruto) return null;

    const sesion = JSON.parse(bruto);

    if (!sesion?.usuario?.id || !ROLES.includes(sesion.usuario.rol)) return null;
    return sesion;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  if (!disponible()) return;

  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
  } catch {
    /* almacenamiento lleno o bloqueado: la sesión sigue en memoria */
  }
}

export function borrarSesion() {
  if (!disponible()) return;

  try {
    window.sessionStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento no hay nada que borrar */
  }
}
