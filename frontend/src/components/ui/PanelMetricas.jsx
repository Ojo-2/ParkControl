import { cx } from '../../lib/cx.js';

/**
 * Indicadores del día en una sola tarjeta: las celdas se separan con una
 * línea de 1px (el mismo recurso del tablero de cajones) en lugar de una
 * tarjeta por métrica.
 *
 * metricas: [{ etiqueta, valor, sufijo?, detalle? }]
 */
export default function PanelMetricas({ metricas, etiqueta = 'Indicadores del día', className }) {
  return (
    <section
      aria-label={etiqueta}
      className={cx(
        'grid grid-cols-1 gap-px overflow-hidden rounded-card border border-line bg-line-soft sm:grid-cols-2 xl:grid-cols-4',
        className,
      )}
    >
      {metricas.map((metrica) => (
        <div key={metrica.etiqueta} className="bg-surface p-4 sm:p-5">
          <dl>
            <dt className="text-[13px] font-medium leading-[18px] text-ink-3">
              {metrica.etiqueta}
            </dt>
            <dd className="mt-1.5 flex items-baseline gap-1.5">
              <span
                className={cx(
                  'font-mono font-semibold leading-none tracking-[-0.01em] tabular-nums text-ink',
                  metrica.valor?.length > 9 ? 'text-[24px] sm:text-[26px]' : 'text-[26px] sm:text-[28px]',
                )}
              >
                {metrica.valor}
              </span>
              {metrica.sufijo && (
                <span className="text-sm font-semibold text-ink-3">{metrica.sufijo}</span>
              )}
            </dd>
          </dl>
          {metrica.detalle && (
            <p className="mt-2 text-xs leading-4 text-ink-3">{metrica.detalle}</p>
          )}
        </div>
      ))}
    </section>
  );
}
