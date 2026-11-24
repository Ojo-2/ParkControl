import { useCallback, useEffect, useState } from 'react';
import { getMapaCajones } from '../services/api.js';

/**
 * Estado del tablero de ocupación: carga inicial, recarga manual y el error de
 * red. `recargar` se llama después de registrar una entrada o un pago para que
 * los cajones reflejen el estado real del backend.
 */
export function useMapaCajones() {
  const [pisos, setPisos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [actualizadoEn, setActualizadoEn] = useState(null);

  const recargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const datos = await getMapaCajones();
      setPisos(Array.isArray(datos) ? datos : []);
      setActualizadoEn(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // La carga inicial del tablero al montar es intencional: es una lectura a
    // un sistema externo (la API), no un estado derivado.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    recargar();
  }, [recargar]);

  return { pisos, cargando, error, actualizadoEn, recargar };
}
