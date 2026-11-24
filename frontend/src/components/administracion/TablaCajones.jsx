import { useState } from 'react';
import TablaDatos from '../ui/TablaDatos.jsx';
import BadgeEstado from '../ui/BadgeEstado.jsx';
import Button from '../ui/Button.jsx';
import Aviso from '../ui/Aviso.jsx';
import { actualizarCajon, eliminarCajon } from '../../services/api.js';
import { ESTADO_CAJON, ETIQUETA_CATEGORIA } from '../../lib/dominio.js';
import { conteo } from '../../lib/formato.js';

/**
 * Inventario de cajones con acciones de fila.
 *
 * Un cajón ocupado no puede cambiar de estado ni darse de baja: primero hay
 * que cobrar la salida. La acción queda deshabilitada y el motivo se escribe
 * al lado, en lugar de dejar un botón que falle al pulsarlo.
 */
export default function TablaCajones({ pisos, cargando = false, onRecargar, onAnuncio }) {
  const [ocupado, setOcupado] = useState(null);
  const [confirmando, setConfirmando] = useState(null);
  const [errorAccion, setErrorAccion] = useState('');

  const filas = pisos.flatMap((piso) =>
    piso.cajones.map((cajon) => ({ ...cajon, pisoNombre: piso.nombre })),
  );

  const disponibles = filas.filter((c) => c.estado === ESTADO_CAJON.DISPONIBLE).length;
  const enUso = filas.filter((c) => c.estado === ESTADO_CAJON.OCUPADO).length;

  async function cambiarEstado(cajon) {
    const siguiente =
      cajon.estado === ESTADO_CAJON.MANTENIMIENTO
        ? ESTADO_CAJON.DISPONIBLE
        : ESTADO_CAJON.MANTENIMIENTO;

    setOcupado(cajon.id);
    setErrorAccion('');

    try {
      await actualizarCajon(cajon.id, { estado: siguiente });
      onAnuncio(
        siguiente === ESTADO_CAJON.DISPONIBLE
          ? `Cajón ${cajon.codigo} marcado como disponible.`
          : `Cajón ${cajon.codigo} en mantenimiento.`,
      );
      await onRecargar();
    } catch (error) {
      setErrorAccion(error.message);
    } finally {
      setOcupado(null);
    }
  }

  async function darDeBaja(cajon) {
    setOcupado(cajon.id);
    setErrorAccion('');

    try {
      await eliminarCajon(cajon.id);
      setConfirmando(null);
      onAnuncio(`Cajón ${cajon.codigo} dado de baja.`);
      await onRecargar();
    } catch (error) {
      setErrorAccion(error.message);
    } finally {
      setOcupado(null);
    }
  }

  const acciones = (cajon) => {
    const bloqueado = cajon.estado === ESTADO_CAJON.OCUPADO || Boolean(cajon.estanciaActivaId);
    const aMantenimiento = cajon.estado !== ESTADO_CAJON.MANTENIMIENTO;

    return (
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <Button
          tamano={44}
          onClick={() => cambiarEstado(cajon)}
          disabled={bloqueado || ocupado === cajon.id}
          aria-label={`${
            aMantenimiento ? 'Poner en mantenimiento' : 'Marcar disponible'
          } ${cajon.codigo}`}
          className="px-2.5"
        >
          <span className="hidden lg:inline">
            {aMantenimiento ? 'Mantenimiento' : 'Disponible'}
          </span>
          <span aria-hidden="true" className="text-[13px] font-semibold lg:hidden">
            {aMantenimiento ? 'Mant.' : 'Disp.'}
          </span>
        </Button>

        <Button
          tamano={44}
          variante="peligro"
          onClick={() => setConfirmando(cajon)}
          disabled={bloqueado || ocupado === cajon.id}
          aria-label={`Dar de baja ${cajon.codigo}`}
          className="px-2.5"
        >
          Baja
        </Button>

        {bloqueado && (
          <p className="basis-full text-[11px] leading-4 text-ink-3 sm:text-right">
            Ocupado: cobra la salida antes de cambiarlo.
          </p>
        )}
      </div>
    );
  };

  const columnas = [
    { clave: 'codigo', encabezado: 'Código', mono: true },
    { clave: 'pisoNombre', encabezado: 'Piso' },
    {
      clave: 'categoria',
      encabezado: 'Categoría',
      render: (fila) => ETIQUETA_CATEGORIA[fila.categoria] ?? fila.categoria,
    },
    {
      clave: 'estado',
      encabezado: 'Estado',
      render: (fila) => <BadgeEstado estado={fila.estado} />,
    },
    { clave: 'acciones', encabezado: '', acciones: true, render: acciones },
  ];

  return (
    <div>
      {errorAccion && (
        <Aviso id="cajones-error" className="mb-3">
          {errorAccion}
        </Aviso>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">Cajones registrados</h3>
        <p className="text-xs text-ink-3">
          {conteo(filas.length, 'cajón', 'cajones')} ·{' '}
          {conteo(disponibles, 'disponible', 'disponibles')} ·{' '}
          {conteo(enUso, 'ocupado', 'ocupados')}
        </p>
      </div>

      <TablaDatos
        className="mt-3"
        titulo="Cajones registrados"
        columnas={columnas}
        filas={filas}
        claveFila="id"
        cargando={cargando}
        cargandoTexto="Cargando cajones…"
        vacio={<p className="text-sm text-ink-3">Sin cajones registrados.</p>}
      />

      {confirmando && (
        <div
          role="group"
          aria-labelledby="confirmar-baja-cajon"
          className="mt-3 rounded-control border border-busy-ink/40 bg-canvas p-3"
        >
          <p id="confirmar-baja-cajon" className="text-sm text-ink">
            ¿Dar de baja el cajón{' '}
            <span className="font-mono font-semibold tabular-nums">{confirmando.codigo}</span> de{' '}
            {confirmando.pisoNombre}?
          </p>
          <p className="mt-1 text-xs leading-4 text-ink-3">
            Deja de ofrecerse en caja. El historial de estancias se conserva.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button tamano={44} onClick={() => setConfirmando(null)}>
              Cancelar
            </Button>
            <Button
              variante="peligro"
              tamano={44}
              onClick={() => darDeBaja(confirmando)}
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
