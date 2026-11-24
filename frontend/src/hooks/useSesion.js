import { useContext } from 'react';
import { SesionContexto } from '../context/sesionContexto.js';

/** Sesión activa: { usuario, iniciadaEn, iniciarSesion, cerrarSesion }. */
export function useSesion() {
  const contexto = useContext(SesionContexto);

  if (!contexto) {
    throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  }

  return contexto;
}
