import { Fragment, useMemo } from 'react';
import { Bike, Car, RefreshCw } from 'lucide-react';
import BadgeEstado from './ui/BadgeEstado.jsx';
import Button from './ui/Button.jsx';
import Aviso from './ui/Aviso.jsx';
import { conteo, horaCorta } from '../lib/formato.js';
import { cx } from '../lib/cx.js';

const CATEGORIA = {
  AUTOMOVIL: { etiqueta: 'Automóvil', icono: Car },
  MOTOCICLETA: { etiqueta: 'Motocicleta', icono: Bike },
};

function sumarPisos(pisos) {
  return pisos.reduce(
    (total, piso) => ({
      disponibles: total.disponibles + (piso.resumen?.disponibles ?? 0),
      ocupados: total.ocupados + (piso.resumen?.ocupados ?? 0),
      mantenimiento: total.mantenimiento + (piso.resumen?.mantenimiento ?? 0),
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
      <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
        <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-maint-ink" />
        {mantenimiento} mantenimiento
      </span>
    </div>
  );
}

function Cajon({ cajon }) {
  const categoria = CATEGORIA[cajon.categoria] ?? { etiqueta: cajon.categoria, icono: Car };
  const Icono = categoria.icono;
  const estaOcupado = cajon.estado === 'OCUPADO';

  return (
    <li className="flex min-h-[74px] flex-col justify-center gap-1.5 bg-surface px-4 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="whitespace-nowrap font-mono text-[15px] font-semibold tracking-[0.02em] tabular-nums text-ink">
          {cajon.codigo}
        </span>
        <BadgeEstado estado={cajon.estado} />
      </div>
      <span className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
        <Icono size={14} aria-hidden="true" className="shrink-0 text-ink-4" />
        {categoria.etiqueta}
      </span>
      {estaOcupado && cajon.placaActual && (
        <span
          className="mt-0.5 inline-flex items-center gap-1 rounded bg-busy-ink/10 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-widest text-busy-ink"
          title={`Placa del vehículo estacionado: ${cajon.placaActual}`}
        >
          {cajon.placaActual}
        </span>
      )}
    </li>
  );
}

/**
 * Tablero de ocupación. En pantallas angostas es una franja bajo la operación
 * (cuatro cajones en una fila, dos por fila en el teléfono); a partir de 1440px
 * pasa a la columna izquierda y apila los cajones.
 */
export default function TableroCajones({ pisos, cargando, error, actualizadoEn, onRecargar }) {
  const conteos = useMemo(() => sumarPisos(pisos), [pisos]);
  const variosPisos = pisos.length > 1;
  const titulo = variosPisos ? 'Ocupación' : pisos[0]?.nombre ?? 'Ocupación';

  const anuncio = cargando
    ? 'Actualizando tablero.'
    : error || pisos.length === 0
      ? ''
      : `Tablero: ${conteo(conteos.disponibles, 'disponible', 'disponibles')}, ${conteo(
          conteos.ocupados,
          'ocupado',
          'ocupados',
        )}.`;

  return (
    <section
      aria-labelledby="tablero-titulo"
      aria-busy={cargando || undefined}
      className="rounded-card border border-line bg-surface p-4 sm:p-5"
    >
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
          <RefreshCw
            size={15}
            aria-hidden="true"
            className={cargando ? 'animate-spin' : undefined}
          />
          Actualizar
        </Button>
      </div>

      <Conteos className="mt-2" {...conteos} />

      {error && (
        <Aviso className="mt-3">
          {error} Usa «Actualizar» para reintentar.
        </Aviso>
      )}

      {pisos.length === 0 && !cargando && !error && (
        <p className="mt-4 text-sm text-ink-3">Sin cajones registrados en la infraestructura.</p>
      )}

      <div className="mt-3 space-y-4">
        {pisos.map((piso) => {
          const lista =
            piso.cajones.length === 0 ? (
              <p className="text-xs text-ink-3">Sin cajones en este piso.</p>
            ) : (
              <ul className="rejilla-cajones overflow-hidden rounded-control border border-line-soft bg-line-soft">
                {piso.cajones.map((cajon) => (
                  <Cajon key={cajon.id} cajon={cajon} />
                ))}
              </ul>
            );

          if (!variosPisos) return <Fragment key={piso.id}>{lista}</Fragment>;

          return (
            <section key={piso.id} aria-labelledby={`piso-${piso.id}`} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={`piso-${piso.id}`} className="text-[13px] font-semibold text-ink-2">
                  {piso.nombre}
                </h3>
                <Conteos {...piso.resumen} />
              </div>
              {lista}
            </section>
          );
        })}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </section>
  );
}
