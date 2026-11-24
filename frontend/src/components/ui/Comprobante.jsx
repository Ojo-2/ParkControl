import { CheckCircle2 } from 'lucide-react';
import { cx } from '../../lib/cx.js';

/**
 * Comprobante de una operación terminada.
 * Permanece en pantalla hasta que la cajera inicie otra operación: no hay
 * temporizador que borre el folio o el token de autofactura mientras se leen.
 */
export default function Comprobante({ titulo, descripcion, filas, acciones, refTitulo }) {
  return (
    <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-2.5">
        <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-free-ink" />
        <div>
          <h2
            ref={refTitulo}
            tabIndex={-1}
            className="text-base font-semibold text-ink outline-none"
          >
            {titulo}
          </h2>
          {descripcion && <p className="mt-1 text-[13px] leading-5 text-ink-3">{descripcion}</p>}
        </div>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {filas.map((fila) => (
          <div
            key={fila.etiqueta}
            className={cx(
              'flex items-baseline justify-between gap-3 border-b border-line-soft pb-1.5',
              fila.ancho && 'sm:col-span-2',
            )}
          >
            <dt className="text-[13px] text-ink-3">{fila.etiqueta}</dt>
            <dd
              className={cx(
                'text-right text-sm font-medium text-ink',
                fila.mono && 'font-mono tabular-nums',
                fila.destacado && 'text-[15px] font-semibold',
              )}
            >
              {fila.valor}
            </dd>
          </div>
        ))}
      </dl>

      {acciones && (
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">{acciones}</div>
      )}
    </section>
  );
}
