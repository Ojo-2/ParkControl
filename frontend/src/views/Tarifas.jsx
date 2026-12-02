import { useEffect, useRef, useState } from 'react';
import { Save, Undo2 } from 'lucide-react';
import FormularioTarifas from '../components/tarifas/FormularioTarifas.jsx';
import ListaPromociones from '../components/tarifas/ListaPromociones.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import Button from '../components/ui/Button.jsx';
import { TextField } from '../components/ui/Campos.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { getTarifas, actualizarTarifas } from '../services/api.js';
import { fechaHora, moneda } from '../lib/formato.js';

// ---------------------------------------------------------------------------
// Sub-formulario: Precios de suscripciones
// ---------------------------------------------------------------------------
function FormularioSuscripciones({ tarifas, onGuardado }) {
  const [mensual,     setMensual]     = useState(() => String(tarifas?.precioSuscripcionMensual    ?? ''));
  const [trimestral,  setTrimestral]  = useState(() => String(tarifas?.precioSuscripcionTrimestral ?? ''));
  const [anual,       setAnual]       = useState(() => String(tarifas?.precioSuscripcionAnual      ?? ''));
  const [errores,     setErrores]     = useState({});
  const [errorG,      setErrorG]      = useState('');
  const [guardando,   setGuardando]   = useState(false);
  const [confirmado,  setConfirmado]  = useState(false);

  // Reiniciar borradores cuando cambian las tarifas desde fuera
  const original = {
    mensual:    String(tarifas?.precioSuscripcionMensual    ?? ''),
    trimestral: String(tarifas?.precioSuscripcionTrimestral ?? ''),
    anual:      String(tarifas?.precioSuscripcionAnual      ?? ''),
  };
  const sinCambios =
    mensual === original.mensual &&
    trimestral === original.trimestral &&
    anual === original.anual;

  function validar() {
    const e = {};
    const checks = { mensual, trimestral, anual };
    for (const [k, v] of Object.entries(checks)) {
      const n = Number(v);
      if (v === '' || !Number.isFinite(n) || n < 0)
        e[k] = 'Ingresa un importe válido (≥ 0).';
    }
    return e;
  }

  function descartar() {
    setMensual(original.mensual); setTrimestral(original.trimestral); setAnual(original.anual);
    setErrores({}); setErrorG(''); setConfirmado(false);
  }

  async function guardar(e) {
    e.preventDefault();
    const nuevosErrores = validar();
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length) return;

    setGuardando(true); setErrorG('');
    try {
      const actualizadas = await actualizarTarifas({
        precioSuscripcionMensual:    Number(mensual),
        precioSuscripcionTrimestral: Number(trimestral),
        precioSuscripcionAnual:      Number(anual),
      });
      setConfirmado(true);
      onGuardado(actualizadas);
    } catch (err) { setErrorG(err.message); }
    finally { setGuardando(false); }
  }

  const CONCEPTOS = [
    { clave: 'mensual',    etiqueta: 'Plan Mensual',    valor: mensual,    set: setMensual    },
    { clave: 'trimestral', etiqueta: 'Plan Trimestral', valor: trimestral, set: setTrimestral },
    { clave: 'anual',      etiqueta: 'Plan Anual',      valor: anual,      set: setAnual      },
  ];

  return (
    <form onSubmit={guardar} noValidate className="mt-3">
      <div className="divide-y divide-line-soft border-y border-line-soft">
        {CONCEPTOS.map(({ clave, etiqueta, valor, set }) => {
          const vigente = tarifas?.[`precioSuscripcion${clave.charAt(0).toUpperCase()}${clave.slice(1)}`];
          return (
            <div key={clave} className="grid gap-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_190px] sm:items-center sm:gap-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{etiqueta}</p>
                <p className="mt-0.5 text-xs leading-4 text-ink-3">
                  Vigente{' '}
                  <span className="font-mono font-medium tabular-nums text-ink-2">
                    {vigente != null ? moneda(vigente) : '—'}
                  </span>
                </p>
              </div>
              <div>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={valor}
                    onChange={(e) => { set(e.target.value); if (errores[clave]) setErrores((p) => { const n = { ...p }; delete n[clave]; return n; }); if (confirmado) setConfirmado(false); }}
                    className={`w-full h-13 rounded-control border ${errores[clave] ? 'border-busy-ink' : 'border-field-line'} bg-surface px-3.5 pr-14 font-mono text-base font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-brand`}
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] font-medium text-ink-4">MXN</span>
                </div>
                {errores[clave] && <p className="mt-1.5 text-[13px] font-medium text-busy-ink">{errores[clave]}</p>}
              </div>
            </div>
          );
        })}
      </div>

      {errorG && <Aviso className="mt-3">{errorG}</Aviso>}
      {confirmado && <Aviso tono="exito" className="mt-3">Precios de suscripciones guardados.</Aviso>}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button tamano={44} onClick={descartar} disabled={sinCambios || guardando} className="order-2 sm:order-1">
          <Undo2 size={15} aria-hidden="true" /> Descartar
        </Button>
        <Button type="submit" variante="primary" tamano={52} disabled={guardando || sinCambios} aria-busy={guardando} className="order-1 sm:order-2">
          <Save size={16} aria-hidden="true" />
          {guardando ? 'Guardando…' : 'Guardar precios'}
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Vista principal
// ---------------------------------------------------------------------------
export default function Tarifas() {
  const { datos: tarifas, cargando, error, recargar, setDatos } = useRecurso(() => getTarifas());
  const [anuncio, setAnuncio] = useState('');
  const refTitulo = useRef(null);

  useEffect(() => { refTitulo.current?.focus(); }, []);

  function alGuardar(actualizadas) {
    setDatos(actualizadas);
    setAnuncio('Tarifas guardadas. La caja cotiza con los nuevos importes.');
  }

  function alCambiarPromociones(actualizadas) {
    setDatos(actualizadas);
    setAnuncio('Promociones actualizadas.');
  }

  function alGuardarSuscripciones(actualizadas) {
    setDatos(actualizadas);
    setAnuncio('Precios de suscripciones actualizados.');
  }

  return (
    <section aria-labelledby="tarifas-titulo">
      <div className="min-w-0">
        <h2 id="tarifas-titulo" ref={refTitulo} tabIndex={-1}
          className="text-lg font-semibold tracking-[-0.01em] text-ink outline-none">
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
          <button type="button" onClick={() => recargar()} className="font-semibold underline underline-offset-2">
            Reintentar
          </button>
        </Aviso>
      )}

      {/* Fila 1: Tarifas de estancia + Promociones */}
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] xl:items-start">
        <section aria-labelledby="politica-titulo" className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="politica-titulo" className="text-sm font-semibold text-ink">Importes por estancia</h3>
            <p className="text-xs text-ink-3">Aplica a nuevas cotizaciones</p>
          </div>
          {cargando && !tarifas
            ? <p className="mt-4 text-sm text-ink-3">Cargando tarifas…</p>
            : tarifas
              ? <FormularioTarifas tarifas={tarifas} onGuardado={alGuardar} />
              : null}
        </section>

        <section aria-labelledby="promociones-titulo" className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="promociones-titulo" className="text-sm font-semibold text-ink">Promociones</h3>
            <p className="text-xs text-ink-3">Se eligen al cobrar la salida</p>
          </div>
          {cargando && !tarifas
            ? <p className="mt-4 text-sm text-ink-3">Cargando promociones…</p>
            : <ListaPromociones descuentos={tarifas?.descuentos ?? []} onCambiado={alCambiarPromociones} />}
        </section>
      </div>

      {/* Fila 2: Precios de suscripciones */}
      <section aria-labelledby="subs-precios-titulo" className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="subs-precios-titulo" className="text-sm font-semibold text-ink">Precios de suscripciones</h3>
          <p className="text-xs text-ink-3">Referencia para el alta de abonados · no se aplican automáticamente al cobro</p>
        </div>
        {cargando && !tarifas
          ? <p className="mt-4 text-sm text-ink-3">Cargando…</p>
          : tarifas
            ? <FormularioSuscripciones tarifas={tarifas} onGuardado={alGuardarSuscripciones} />
            : null}
      </section>

      <p role="status" aria-live="polite" className="sr-only">{anuncio}</p>
    </section>
  );
}
