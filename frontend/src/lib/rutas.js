import { Boxes, LayoutList, Receipt, SlidersHorizontal } from 'lucide-react';

/**
 * Destinos de la barra superior. Es la única lista: de aquí salen el menú de
 * escritorio, el menú móvil, la guardia de permisos y la vista inicial por rol,
 * así que no pueden desincronizarse.
 */

export const VISTAS = Object.freeze({
  CAJA: 'caja',
  REPORTES: 'reportes',
  TARIFAS: 'tarifas',
  ADMINISTRACION: 'administracion',
});

export const DESTINOS = Object.freeze([
  { id: VISTAS.CAJA, etiqueta: 'Caja', icono: LayoutList, soloAdmin: false },
  { id: VISTAS.REPORTES, etiqueta: 'Reportes', icono: Receipt, soloAdmin: true },
  {
    id: VISTAS.TARIFAS,
    etiqueta: 'Tarifas y promociones',
    /* En la barra se abrevia: el título completo encabeza la vista. */
    etiquetaBarra: 'Tarifas',
    icono: SlidersHorizontal,
    soloAdmin: true,
  },
  { id: VISTAS.ADMINISTRACION, etiqueta: 'Administración', icono: Boxes, soloAdmin: true },
]);

/** Vista que se abre al entrar, según el rol. */
export const VISTA_INICIAL = Object.freeze({
  CAJERO: VISTAS.CAJA,
  ADMINISTRADOR: VISTAS.REPORTES,
});

export function esAdministrador(usuario) {
  return usuario?.rol === 'ADMINISTRADOR';
}

/** Un cajero sólo entra a Caja; el resto de vistas exige Administrador. */
export function puedeVer(usuario, vista) {
  if (!usuario) return false;

  const destino = DESTINOS.find((d) => d.id === vista);
  if (!destino) return false;

  return destino.soloAdmin ? esAdministrador(usuario) : true;
}

/** Destinos visibles para el rol, en el orden de la barra. */
export function destinosPara(usuario) {
  return DESTINOS.filter((destino) => puedeVer(usuario, destino.id));
}

/**
 * Convierte el hash en una vista conocida. Un hash desconocido devuelve '',
 * para que la aplicación caiga en la vista inicial del rol sin reescribir la
 * URL del usuario.
 */
export function vistaDesdeHash(hash) {
  const limpio = String(hash ?? '').replace(/^#/, '').trim();
  return Object.values(VISTAS).includes(limpio) ? limpio : '';
}

/** Ruta de la vista para la barra de direcciones. */
export function hashDeVista(vista) {
  return vista ? `#${vista}` : '';
}
