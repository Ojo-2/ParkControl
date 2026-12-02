import { useMemo, useState } from 'react';
import { Bike, Car, RefreshCw } from 'lucide-react';
import BadgeEstado from './ui/BadgeEstado.jsx';
import Button from './ui/Button.jsx';
import Aviso from './ui/Aviso.jsx';
import { conteo, horaCorta } from '../lib/formato.js';
import { cx } from '../lib/cx.js';

const CATEGORIA = {
  AUTOMOVIL:   { etiqueta: 'Automóvil',  icono: Car  },
  MOTOCICLETA: { etiqueta: 'Motocicleta', icono: Bike },
};

function sumarPisos(pisos) {
  return pisos.reduce(
    (total, piso) => ({
      disponibles:  total.disponibles  + (piso.resumen?.disponibles  ?? 0),
      ocupados:     total.ocupados     + (piso.resumen?.ocupados     ?? 0),
      mantenimiento:total.mantenimiento+ (piso.resumen?.mantenimiento?? 0),
    }),
    { disponibles: 0, ocupados: 0, mantenimiento: 0 },
  );
}

function Conteos({ disponibles = 0, ocupados = 0, mantenimiento = 0, className }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-1', className)}>
      <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
        <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-free-ink" />
        {conteo(disponibles, 'disponible', 'disponibles')}
      </span>
      <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
        <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-busy-ink" />
        {conteo(ocupados, 'ocupado', 'ocupados')}
      </span>
      {mantenimiento > 0 && (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
          <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-maint-ink" />
          {mantenimiento} mantenimiento
        </span>
      )}
    </div>
  );
}

/**
 * Tarjeta individual de cajón.
 * - Disponible → placa en verde (nunca hay, se muestra solo el estado).
 * - Ocupado    → placa del vehículo en badge rojo visible.
 */
function Cajon({ cajon }) {
  const categoria   = CATEGORIA[cajon.categoria] ?? { etiqueta: cajon.categoria, icono: Car };
  const Icono       = categoria.icono;
  const estaOcupado = cajon.estado === 'OCUPADO';

  return (
    <li
      className={cx(
        'flex min-h-[82px] flex-col justify-center gap-1 px-4 py-3',
        estaOcupado ? 'bg-red-50' : 'bg-surface',
      )}
    >
      {/* Código del cajón + badge de estado */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={cx(
            'whitespace-nowrap font-mono text-[15px] font-semibold tracking-[0.02em] tabular-nums',
            estaOcupado ? 'text-red-700' : 'text-ink',
          )}
        >
          {cajon.codigo}
        </span>
        <BadgeEstado estado={cajon.estado} />
      </div>

      {/* Categoría del cajón */}
      <span className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
        <Icono size={13} aria-hidden="true" className="shrink-0 text-ink-4" />
        {categoria.etiqueta}
      </span>

      {/* Placa del vehículo estacionado */}
      {estaOcupado && cajon.placaActual && (
        <span
          className="mt-0.5 inline-flex items-center rounded bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-widest text-red-700"
          title={`Vehículo: ${cajon.placaActual}`}
          aria-label={`Placa: ${cajon.placaActual}`}
        >
          {cajon.placaActual}
        </span>
      )}

      {/* Sin placa registrada aún pero cajón ocupado */}
      {estaOcupado && !cajon.placaActual && (
        <span className="mt-0.5 text-[10px] text-red-400">En uso</span>
      )}

      {/* Cajón libre — indicador verde pequeño */}
      {!estaOcupado && cajon.estado === 'DISPONIBLE' && (
        <span className="mt-0.5 text-[10px] font-medium text-free-ink">Libre</span>
      )}
    </li>
  );
}

/**
 * TableroCajones
 *
 * Cuando hay más de un piso, muestra pestañas de selección (una por piso)
 * y solo renderiza los cajones del piso activo.
 * Cuando hay un solo piso, se omiten las pestañas y se muestra directamente.
 */
export default function TableroCajones({ pisos, cargando, error, actualizadoEn, onRecargar }) {
  const conteos    = useMemo(() => sumarPisos(pisos), [pisos]);
  const variosPisos = pisos.length > 1;

  // Pestaña activa: id del piso seleccionado (inicia con el primero)
  const [pisoActivoId, setPisoActivoId] = useState(() => pisos[0]?.id ?? null);

  // Si llegan nuevos pisos y el activo ya no existe, seleccionar el primero
  const pisoActivo = pisos.find((p) => p.id === pisoActivoId) ?? pisos[0] ?? null;

  const titulo = variosPisos
    ? 'Ocupación'
    : pisos[0]?.nombre ?? 'Ocupación';

  const anuncio = cargando
    ? 'Actualizando tablero.'
    : !error && pisos.length > 0
      ? `Tablero: ${conteo(conteos.disponibles, 'disponible', 'disponibles')}, ${conteo(conteos.ocupados, 'ocupado', 'ocupados')}.`
      : '';

  return (
    <section
      aria-labelledby="tablero-titulo"
      aria-busy={cargando || undefined}
      className="rounded-card border border-line bg-surface p-4 sm:p-5"
    >
      {/* Encabezado con título y botón de actualizar */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 id="tablero-titulo" className="truncate text-sm font-semibold text-ink">
            {titulo}
          </h2>
          {actualizadoEn && !cargando && (
            <p className="mt-0.5 text-xs leading-4 text-ink-3">
              Actualizado {horaCorta(actualizadoEn)}
            </p>
          )}
        </div>
        <Button
          tamano={44}
          onClick={onRecargar}
          disabled={cargando}
          aria-label={cargando ? 'Actualizando tablero' : 'Actualizar tablero'}
        >
          <RefreshCw size={15} aria-hidden="true" className={cargando ? 'animate-spin' : undefined} />
          Actualizar
        </Button>
      </div>

      {/* Conteos globales */}
      <Conteos className="mt-2" {...conteos} />

      {/* Error */}
      {error && (
        <Aviso className="mt-3">{error} Usa «Actualizar» para reintentar.</Aviso>
      )}

      {/* Sin cajones */}
      {pisos.length === 0 && !cargando && !error && (
        <p className="mt-4 text-sm text-ink-3">Sin cajones registrados en la infraestructura.</p>
      )}

      {/* ── Pestañas de piso (solo con más de un piso) ── */}
      {variosPisos && (
        <div
          role="tablist"
          aria-label="Seleccionar piso"
          className="mt-4 flex flex-wrap gap-1 border-b border-line-soft"
        >
          {pisos.map((piso) => {
            const activo = piso.id === pisoActivo?.id;
            return (
              <button
                key={piso.id}
                role="tab"
                type="button"
                aria-selected={activo}
                aria-controls={`panel-piso-${piso.id}`}
                id={`tab-piso-${piso.id}`}
                onClick={() => setPisoActivoId(piso.id)}
                className={cx(
                  'relative inline-flex h-10 items-center gap-1.5 rounded-t-control px-3 text-[13px] transition-colors',
                  activo
                    ? 'font-semibold text-brand'
                    : 'font-medium text-ink-3 hover:text-ink',
                )}
              >
                {piso.nombre}
                {/* Indicador de cajones ocupados en la pestaña */}
                {(piso.resumen?.ocupados ?? 0) > 0 && (
                  <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                    {piso.resumen.ocupados}
                  </span>
                )}
                {activo && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Panel del piso activo ── */}
      {pisoActivo && (
        <div
          id={`panel-piso-${pisoActivo.id}`}
          role={variosPisos ? 'tabpanel' : undefined}
          aria-labelledby={variosPisos ? `tab-piso-${pisoActivo.id}` : undefined}
          className="mt-3"
        >
          {/* Resumen del piso (solo con múltiples pisos) */}
          {variosPisos && (
            <Conteos className="mb-3" {...(pisoActivo.resumen ?? {})} />
          )}

          {/* Grid de cajones */}
          {pisoActivo.cajones?.length === 0 ? (
            <p className="text-xs text-ink-3">Sin cajones en este piso.</p>
          ) : (
            <ul className="rejilla-cajones overflow-hidden rounded-control border border-line-soft bg-line-soft">
              {(pisoActivo.cajones ?? []).map((cajon) => (
                <Cajon key={cajon.id} cajon={cajon} />
              ))}
            </ul>
          )}
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </section>
  );
}
