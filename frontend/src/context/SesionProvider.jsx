import { useCallback, useMemo, useState } from 'react';
import { SesionContexto } from './sesionContexto.js';
import { iniciarSesion as iniciarSesionApi } from '../services/api.js';
import { borrarSesion, guardarSesion, leerSesion } from '../lib/sesion.js';

/**
 * Sesión del personal. Se hidrata desde sessionStorage en el inicializador de
 * useState (nunca dentro de un efecto) para que el primer render ya sepa si
 * hay sesión y no parpadee el login.
 */
export default function ProveedorSesion({ children }) {
  const [sesion, setSesion] = useState(() => leerSesion());

  const iniciarSesion = useCallback(async ({ usuario, contrasena }) => {
    const nueva = await iniciarSesionApi({ usuario, contrasena });
    guardarSesion(nueva);
    setSesion(nueva);
    return nueva;
  }, []);

  const cerrarSesion = useCallback(() => {
    borrarSesion();
    setSesion(null);
  }, []);

  const valor = useMemo(
    () => ({
      usuario: sesion?.usuario ?? null,
      iniciadaEn: sesion?.iniciadaEn ?? null,
      iniciarSesion,
      cerrarSesion,
    }),
    [sesion, iniciarSesion, cerrarSesion],
  );

  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>;
}
