import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Carga de un recurso con estados de carga y error.
 *
 * `cargar` se usa para la carga inicial. Para recargar con otros parámetros
 * (otro día, después de guardar) se llama `recargar(nuevaCarga)` desde el
 * manejador del evento: así no hay setState síncrono dentro de un efecto y el
 * pedido anterior puede descartarse cuando el componente se desmonta.
 */
export function useRecurso(cargar) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const cargarRef = useRef(cargar);

  // Mantiene la última función de carga sin volver a disparar la inicial.
  useEffect(() => {
    cargarRef.current = cargar;
  });

  useEffect(() => {
    let vigente = true;

    (async () => {
      try {
        const resultado = await cargarRef.current();
        if (!vigente) return;
        setDatos(resultado);
        setError('');
      } catch (err) {
        if (!vigente) return;
        setError(err.message);
      } finally {
        if (vigente) setCargando(false);
      }
    })();

    return () => {
      vigente = false;
    };
  }, []);

  const recargar = useCallback(async (cargarNueva) => {
    if (typeof cargarNueva === 'function') cargarRef.current = cargarNueva;

    setCargando(true);
    setError('');

    try {
      const resultado = await cargarRef.current();
      setDatos(resultado);
      return resultado;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setCargando(false);
    }
  }, []);

  return { datos, cargando, error, recargar, setDatos };
}
