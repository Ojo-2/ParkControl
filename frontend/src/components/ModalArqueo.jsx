/**
 * ModalArqueo.jsx
 * Modal de Cierre de Caja / Arqueo de turno.
 */
import { useEffect, useState } from 'react';
import { CheckCircle2, Printer, RefreshCw, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import { getArqueoCaja } from '../services/api.js';
import { moneda, fechaHora } from '../lib/formato.js';
import { imprimirArqueo } from '../lib/imprimirArqueo.js';

export default function ModalArqueo({ inicioTurno, onCerrar, onConfirmar }) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setCargando(true);
    getArqueoCaja(inicioTurno)
      .then(setDatos)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [inicioTurno]);

  function confirmar() {
    if (datos) {
      imprimirArqueo(datos);
      onConfirmar?.();
    }
  }

  return (
    /* Overlay */
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="arqueo-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="relative w-full max-w-md rounded-card border border-line bg-surface p-5 shadow-xl sm:p-6">
        {/* Cerrar */}
        <button
          type="button"
          onClick={onCerrar}
          className="absolute right-3 top-3 rounded-control p-1.5 text-ink-3 hover:bg-canvas"
          aria-label="Cerrar"
        >
          <X size={16} aria-hidden="true" />
        </button>

        <h2 id="arqueo-titulo" className="text-lg font-bold tracking-tight text-ink">
          Cierre de Caja
        </h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Resumen del turno hasta ahora
        </p>

        {cargando && (
          <div className="mt-6 flex items-center justify-center gap-2 py-8 text-sm text-ink-3">
            <RefreshCw size={14} className="animate-spin" /> Cargando arqueo…
          </div>
        )}

        {error && (
          <p className="mt-4 text-sm text-busy-ink">{error}</p>
        )}

        {datos && !cargando && (
          <dl className="mt-5 space-y-3">
            <div className="flex justify-between border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Inicio de turno</dt>
              <dd className="text-sm font-medium text-ink font-mono">{fechaHora(datos.inicioTurno)}</dd>
            </div>
            <div className="flex justify-between border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Entradas registradas</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{datos.totalEntradas}</dd>
            </div>
            <div className="flex justify-between border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Cobros realizados</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{datos.totalCobros}</dd>
            </div>
            <div className="flex justify-between border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Efectivo</dt>
              <dd className="text-sm font-mono tabular-nums text-ink">{moneda(datos.porMetodo?.EFECTIVO?.total ?? 0)}</dd>
            </div>
            <div className="flex justify-between border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Tarjeta</dt>
              <dd className="text-sm font-mono tabular-nums text-ink">{moneda(datos.porMetodo?.TARJETA?.total ?? 0)}</dd>
            </div>
            <div className="flex justify-between border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">
                Suscripciones ({datos.suscripciones?.ventas ?? 0})
              </dt>
              <dd className="text-sm font-mono tabular-nums text-ink">
                {moneda(datos.suscripciones?.total ?? 0)}
              </dd>
            </div>
            <div className="flex justify-between pt-1">
              <dt className="text-sm font-semibold text-ink">Total acumulado en caja</dt>
              <dd className="text-xl font-bold font-mono tabular-nums text-brand">{moneda(datos.montoAcumulado)}</dd>
            </div>
          </dl>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button tamano={44} onClick={onCerrar}>Cancelar</Button>
          <Button
            variante="primary"
            tamano={52}
            onClick={confirmar}
            disabled={!datos || cargando}
          >
            <Printer size={16} aria-hidden="true" />
            Confirmar cierre y descargar ticket
          </Button>
        </div>

        {datos && !cargando && (
          <p className="mt-3 text-center text-xs text-ink-3 flex items-center justify-center gap-1">
            <CheckCircle2 size={12} className="text-emerald-500" />
            Al confirmar se descargará el ticket de arqueo en PDF y se reiniciará el contador del turno.
          </p>
        )}
      </div>
    </div>
  );
}
