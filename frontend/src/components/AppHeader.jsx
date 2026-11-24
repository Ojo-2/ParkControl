import { cx } from '../lib/cx.js';
import { horaCorta } from '../lib/formato.js';

/**
 * Barra superior con la marca, la hora de la última lectura del tablero y el
 * estado de la conexión. El estado vive en una región viva para que un cambio
 * de conexión se anuncie.
 */
export default function AppHeader({ actualizadoEn, enLinea }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-lg font-bold tracking-[-0.01em] text-ink">ParkControl</h1>
          <span aria-hidden="true" className="hidden h-3.5 w-px shrink-0 bg-line sm:block" />
          <span className="hidden text-[13px] text-ink-3 sm:block">Panel de caja</span>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {actualizadoEn && (
            <span className="hidden text-[13px] text-ink-3 md:inline">
              Tablero actualizado {horaCorta(actualizadoEn)}
            </span>
          )}
          <span
            role="status"
            aria-live="polite"
            className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 text-[13px] font-medium text-ink-2"
          >
            <span
              aria-hidden="true"
              className={cx('h-2 w-2 rounded-full', enLinea ? 'bg-free-ink' : 'bg-busy-ink')}
            />
            {enLinea ? 'Tablero en línea' : 'Sin conexión'}
          </span>
        </div>
      </div>
    </header>
  );
}
