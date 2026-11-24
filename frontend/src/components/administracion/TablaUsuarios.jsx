import { useState } from 'react';
import TablaDatos from '../ui/TablaDatos.jsx';
import Button from '../ui/Button.jsx';
import Aviso from '../ui/Aviso.jsx';
import { actualizarUsuario } from '../../services/api.js';
import { ETIQUETA_ROL, ROL } from '../../lib/dominio.js';
import { conteo } from '../../lib/formato.js';
import { cx } from '../../lib/cx.js';

/**
 * Cuentas de acceso. El rol se cambia con un selector en la fila; la baja es
 * lógica (la cuenta queda inactiva y conserva su historial de cobros).
 *
 * Dos invariantes se ven en la propia fila: no puedes dar de baja tu cuenta y
 * siempre debe quedar un administrador activo.
 */
export default function TablaUsuarios({
  usuarios,
  sesion,
  cargando = false,
  onRecargar,
  onAnuncio,
}) {
  const [ocupado, setOcupado] = useState(null);
  const [confirmando, setConfirmando] = useState(null);
  const [errorAccion, setErrorAccion] = useState('');

  const adminsActivos = usuarios.filter(
    (usuario) => usuario.rol === ROL.ADMINISTRADOR && usuario.activo !== false,
  ).length;

  async function cambiarRol(usuario, rol) {
    if (rol === usuario.rol) return;

    setOcupado(usuario.id);
    setErrorAccion('');

    try {
      await actualizarUsuario(usuario.id, { rol });
      onAnuncio(`${usuario.nombre} ahora tiene rol ${ETIQUETA_ROL[rol]}.`);
      await onRecargar();
    } catch (error) {
      setErrorAccion(error.message);
    } finally {
      setOcupado(null);
    }
  }

  async function cambiarEstadoCuenta(usuario, activo) {
    setOcupado(usuario.id);
    setErrorAccion('');

    try {
      await actualizarUsuario(usuario.id, { activo, solicitanteId: sesion?.id });
      setConfirmando(null);
      onAnuncio(`${usuario.nombre}: cuenta ${activo ? 'reactivada' : 'dada de baja'}.`);
      await onRecargar();
    } catch (error) {
      setErrorAccion(error.message);
    } finally {
      setOcupado(null);
    }
  }

  const acciones = (usuario) => {
    const activo = usuario.activo !== false;
    const esPropia = usuario.id === sesion?.id;
    const ultimoAdmin =
      usuario.rol === ROL.ADMINISTRADOR && activo && adminsActivos <= 1;

    const motivo = esPropia
      ? 'Tu propia cuenta'
      : ultimoAdmin
        ? 'Único administrador activo'
        : '';

    return (
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <div>
          <label htmlFor={`rol-${usuario.id}`} className="sr-only">
            Rol de {usuario.nombre}
          </label>
          <select
            id={`rol-${usuario.id}`}
            value={usuario.rol}
            onChange={(evento) => cambiarRol(usuario, evento.target.value)}
            disabled={ocupado === usuario.id || ultimoAdmin}
            className="h-11 rounded-control border border-field-line bg-surface px-2 text-[13px] text-ink disabled:border-line disabled:bg-canvas disabled:text-ink-4"
          >
            {Object.values(ROL).map((valor) => (
              <option key={valor} value={valor}>
                {ETIQUETA_ROL[valor]}
              </option>
            ))}
          </select>
        </div>

        {activo ? (
          <Button
            tamano={44}
            variante="peligro"
            onClick={() => setConfirmando(usuario)}
            disabled={esPropia || ultimoAdmin || ocupado === usuario.id}
            aria-label={`Dar de baja a ${usuario.nombre}`}
            className="px-2.5"
          >
            Baja
          </Button>
        ) : (
          <Button
            tamano={44}
            onClick={() => cambiarEstadoCuenta(usuario, true)}
            disabled={ocupado === usuario.id}
            aria-label={`Reactivar a ${usuario.nombre}`}
            className="px-2.5"
          >
            Reactivar
          </Button>
        )}

        {motivo && (
          <p className="basis-full text-[11px] leading-4 text-ink-3 sm:text-right">{motivo}</p>
        )}
      </div>
    );
  };

  const columnas = [
    { clave: 'nombre', encabezado: 'Nombre' },
    { clave: 'usuario', encabezado: 'Usuario', mono: true },
    {
      clave: 'rol',
      encabezado: 'Rol',
      render: (fila) => ETIQUETA_ROL[fila.rol] ?? fila.rol,
    },
    {
      clave: 'activo',
      encabezado: 'Cuenta',
      render: (fila) => {
        const activo = fila.activo !== false;
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-ink-2">
            <span
              aria-hidden="true"
              className={cx('h-[7px] w-[7px] rounded-full', activo ? 'bg-free-ink' : 'bg-ink-4')}
            />
            {activo ? 'Activo' : 'De baja'}
          </span>
        );
      },
    },
    { clave: 'acciones', encabezado: '', acciones: true, render: acciones },
  ];

  return (
    <div>
      {errorAccion && (
        <Aviso id="usuarios-error" className="mb-3">
          {errorAccion}
        </Aviso>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">Cuentas de acceso</h3>
        <p className="text-xs text-ink-3">
          {conteo(usuarios.length, 'cuenta', 'cuentas')} ·{' '}
          {conteo(adminsActivos, 'administrador activo', 'administradores activos')}
        </p>
      </div>

      <TablaDatos
        className="mt-3"
        titulo="Cuentas de acceso"
        columnas={columnas}
        filas={usuarios}
        claveFila="id"
        cargando={cargando}
        cargandoTexto="Cargando cuentas…"
        vacio={<p className="text-sm text-ink-3">Sin cuentas registradas.</p>}
      />

      {confirmando && (
        <div
          role="group"
          aria-labelledby="confirmar-baja-usuario"
          className="mt-3 rounded-control border border-busy-ink/40 bg-canvas p-3"
        >
          <p id="confirmar-baja-usuario" className="text-sm text-ink">
            ¿Dar de baja la cuenta de{' '}
            <span className="font-semibold">{confirmando.nombre}</span>{' '}
            <span className="font-mono tabular-nums">({confirmando.usuario})</span>?
          </p>
          <p className="mt-1 text-xs leading-4 text-ink-3">
            No podrá iniciar sesión. Sus cobros registrados se conservan.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button tamano={44} onClick={() => setConfirmando(null)}>
              Cancelar
            </Button>
            <Button
              variante="peligro"
              tamano={44}
              onClick={() => cambiarEstadoCuenta(confirmando, false)}
              disabled={ocupado === confirmando.id}
              aria-busy={ocupado === confirmando.id}
            >
              Confirmar baja
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
