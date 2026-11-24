import { useCallback, useSyncExternalStore } from 'react';
import { hashDeVista, vistaDesdeHash } from '../lib/rutas.js';

/**
 * Vista actual leída del hash de la URL.
 *
 * El hash es la única fuente de verdad: el botón atrás y una URL pegada
 * funcionan sin estado duplicado. La navegación usa pushState para que el
 * historial retroceda entre vistas y avisa con un evento propio, porque
 * pushState no dispara `hashchange`.
 */

const EVENTO_RUTA = 'parkcontrol:ruta';

function suscribir(alCambiar) {
  window.addEventListener('hashchange', alCambiar);
  window.addEventListener(EVENTO_RUTA, alCambiar);

  return () => {
    window.removeEventListener('hashchange', alCambiar);
    window.removeEventListener(EVENTO_RUTA, alCambiar);
  };
}

function leerHash() {
  return vistaDesdeHash(window.location.hash);
}

function sinNavegador() {
  return '';
}

export function useRuta() {
  const vista = useSyncExternalStore(suscribir, leerHash, sinNavegador);

  const irA = useCallback((destino) => {
    const url = destino
      ? `${window.location.pathname}${window.location.search}${hashDeVista(destino)}`
      : `${window.location.pathname}${window.location.search}`;

    window.history.pushState(null, '', url);
    window.dispatchEvent(new Event(EVENTO_RUTA));
  }, []);

  return { vista, irA };
}
