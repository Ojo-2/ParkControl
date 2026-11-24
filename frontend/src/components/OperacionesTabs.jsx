import { useRef } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { cx } from '../lib/cx.js';

const TABS = [
  { id: 'entrada', etiqueta: 'Registrar entrada', icono: LogIn },
  { id: 'salida', etiqueta: 'Cobrar salida', icono: LogOut },
];

/**
 * Pestañas de operación con el patrón tabs de WAI-ARIA: role tablist/tab,
 * aria-selected, roving tabindex y flechas para moverse entre pestañas.
 */
export default function OperacionesTabs({ activa, onCambiar, panelId }) {
  const refs = useRef([]);

  function alTeclear(evento, indice) {
    const total = TABS.length;
    let destino = null;

    if (evento.key === 'ArrowRight') destino = (indice + 1) % total;
    if (evento.key === 'ArrowLeft') destino = (indice - 1 + total) % total;
    if (evento.key === 'Home') destino = 0;
    if (evento.key === 'End') destino = total - 1;

    if (destino === null) return;
    evento.preventDefault();
    onCambiar(TABS[destino].id);
    refs.current[destino]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Operaciones de caja"
      className="flex h-13 items-end gap-1 border-b border-line"
    >
      {TABS.map((tab, indice) => {
        const Icono = tab.icono;
        const seleccionada = activa === tab.id;

        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            ref={(el) => {
              refs.current[indice] = el;
            }}
            role="tab"
            type="button"
            aria-selected={seleccionada}
            aria-controls={panelId}
            tabIndex={seleccionada ? 0 : -1}
            onClick={() => onCambiar(tab.id)}
            onKeyDown={(evento) => alTeclear(evento, indice)}
            className={cx(
              'relative inline-flex h-[51px] items-center gap-2 rounded-t-control px-3 text-sm transition-colors sm:px-4',
              seleccionada
                ? 'font-semibold text-brand'
                : 'font-medium text-ink-3 hover:text-ink',
            )}
          >
            <Icono
              size={16}
              aria-hidden="true"
              className={cx('shrink-0', seleccionada ? 'text-brand' : 'text-ink-4')}
            />
            <span className="truncate">{tab.etiqueta}</span>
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
