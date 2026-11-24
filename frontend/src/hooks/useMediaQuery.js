import { useCallback, useSyncExternalStore } from 'react';

/**
 * Suscripción a una media query. Se usa para cambiar entre tabla y lista
 * compacta sin dejar dos estructuras en el DOM: el lector de pantalla recorre
 * sólo la que se muestra.
 */
export function useMediaQuery(consulta) {
  const suscribir = useCallback(
    (alCambiar) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};

      const mq = window.matchMedia(consulta);
      mq.addEventListener('change', alCambiar);

      return () => mq.removeEventListener('change', alCambiar);
    },
    [consulta],
  );

  const coincide = useCallback(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(consulta).matches;
  }, [consulta]);

  return useSyncExternalStore(suscribir, coincide, () => false);
}
