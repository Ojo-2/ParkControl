import { useRef } from 'react';
import { cx } from '../../lib/cx.js';

/**
 * Pestañas con el patrón tablist de WAI-ARIA: role tab, aria-selected,
 * roving tabindex y flechas / Home / End para moverse.
 *
 * Es la misma pestaña que usaba la caja, generalizada para que Administración
 * no reinvente el modelo de teclado.
 *
 * @param {{
 *   items: Array<{ id: string, etiqueta: string, icono?: Function }>,
 *   activa: string,
 *   onCambiar: (id: string) => void,
 *   ariaLabel: string,
 *   panelId: string,
 *   className?: string
 * }} props
 */
export default function Pestanas({ items, activa, onCambiar, ariaLabel, panelId, className }) {
  const refs = useRef([]);

  function alTeclear(evento, indice) {
    const total = items.length;
    let destino = null;

    if (evento.key === 'ArrowRight') destino = (indice + 1) % total;
    if (evento.key === 'ArrowLeft') destino = (indice - 1 + total) % total;
    if (evento.key === 'Home') destino = 0;
    if (evento.key === 'End') destino = total - 1;

    if (destino === null) return;

    evento.preventDefault();
    onCambiar(items[destino].id);
    refs.current[destino]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx('flex h-13 items-end gap-1 overflow-x-auto border-b border-line', className)}
    >
      {items.map((item, indice) => {
        const Icono = item.icono;
        const seleccionada = activa === item.id;

        return (
          <button
            key={item.id}
            id={`tab-${item.id}`}
            ref={(el) => {
              refs.current[indice] = el;
            }}
            role="tab"
            type="button"
            aria-selected={seleccionada}
            aria-controls={panelId}
            tabIndex={seleccionada ? 0 : -1}
            onClick={() => onCambiar(item.id)}
            onKeyDown={(evento) => alTeclear(evento, indice)}
            className={cx(
              'relative inline-flex h-[51px] shrink-0 items-center gap-2 rounded-t-control px-3 text-sm transition-colors sm:px-4',
              seleccionada
                ? 'font-semibold text-brand'
                : 'font-medium text-ink-3 hover:text-ink',
            )}
          >
            {Icono && (
              <Icono
                size={16}
                aria-hidden="true"
                className={cx('shrink-0', seleccionada ? 'text-brand' : 'text-ink-4')}
              />
            )}
            <span className="truncate">{item.etiqueta}</span>
            {seleccionada && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
