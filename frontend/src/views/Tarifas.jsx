import { useEffect, useRef, useState } from 'react';
import FormularioTarifas from '../components/tarifas/FormularioTarifas.jsx';
import ListaPromociones from '../components/tarifas/ListaPromociones.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { getTarifas } from '../services/api.js';
import { fechaHora } from '../lib/formato.js';

/**
 * Política tarifaria y promociones. Son dos ámbitos con guardado propio: los
 * importes se confirman con una acción y cada promoción con la suya, para que
 * un cambio de precio no viaje escondido junto a un descuento.
 */
export default function Tarifas() {
  const { datos: tarifas, cargando, error, recargar, setDatos } = useRecurso(() => getTarifas());
  const [anuncio, setAnuncio] = useState('');
  const refTitulo = useRef(null);

  useEffect(() => {
    refTitulo.current?.focus();
  }, []);

  function alGuardar(actualizadas) {
    setDatos(actualizadas);
    setAnuncio('Tarifas guardadas. La caja cotiza con los nuevos importes.');
  }

  function alCambiarPromociones(actualizadas) {
    setDatos(actualizadas);
    setAnuncio('Promociones actualizadas.');
  }

  return (
    <section aria-labelledby="tarifas-titulo">
      <div className="min-w-0">
        <h2
          id="tarifas-titulo"
          ref={refTitulo}
          tabIndex={-1}
          className="text-lg font-semibold tracking-[-0.01em] text-ink outline-none"
        >
          Tarifas y promociones
        </h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          {tarifas?.actualizadoEn
            ? `Vigentes desde ${fechaHora(tarifas.actualizadoEn)} · IVA 16% incluido`
            : 'Importes con IVA incluido'}
        </p>
      </div>

      {error && (
        <Aviso className="mt-4">
          {error}{' '}
          <button
            type="button"
            onClick={() => recargar()}
            className="font-semibold underline underline-offset-2"
          >
            Reintentar
          </button>
        </Aviso>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] xl:items-start">
        <section
          aria-labelledby="politica-titulo"
          className="rounded-card border border-line bg-surface p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="politica-titulo" className="text-sm font-semibold text-ink">
              Importes por estancia
            </h3>
            <p className="text-xs text-ink-3">Aplica a nuevas cotizaciones</p>
          </div>

          {cargando && !tarifas ? (
            <p className="mt-4 text-sm text-ink-3">Cargando tarifas…</p>
          ) : tarifas ? (
            <FormularioTarifas tarifas={tarifas} onGuardado={alGuardar} />
          ) : null}
        </section>

        <section
          aria-labelledby="promociones-titulo"
          className="rounded-card border border-line bg-surface p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="promociones-titulo" className="text-sm font-semibold text-ink">
              Promociones
            </h3>
            <p className="text-xs text-ink-3">Se eligen al cobrar la salida</p>
          </div>

          {cargando && !tarifas ? (
            <p className="mt-4 text-sm text-ink-3">Cargando promociones…</p>
          ) : (
            <ListaPromociones
              descuentos={tarifas?.descuentos ?? []}
              onCambiado={alCambiarPromociones}
            />
          )}
        </section>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </section>
  );
}
