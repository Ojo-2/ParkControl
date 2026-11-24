import { cx } from '../../lib/cx.js';

const ESTILOS = {
  DISPONIBLE: { texto: 'Disponible', clases: 'bg-free-bg text-free-ink' },
  OCUPADO: { texto: 'Ocupado', clases: 'bg-busy-bg text-busy-ink' },
  MANTENIMIENTO: { texto: 'Mantenimiento', clases: 'bg-maint-bg text-maint-ink' },
};

/** Insignia de estado: siempre el estado escrito más su tinte sólido. */
export default function BadgeEstado({ estado, className }) {
  const config = ESTILOS[estado] ?? ESTILOS.DISPONIBLE;

  return (
    <span
      className={cx(
        'inline-flex h-[22px] shrink-0 items-center rounded-control px-2 text-xs font-semibold',
        config.clases,
        className,
      )}
    >
      {config.texto}
    </span>
  );
}
