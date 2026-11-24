import { cx } from '../../lib/cx.js';

const BASE =
  'inline-flex select-none items-center justify-center gap-2 rounded-control transition-colors duration-150 disabled:cursor-not-allowed';

const VARIANTES = {
  primary:
    'bg-brand text-white hover:bg-brand-strong disabled:bg-line-soft disabled:text-ink-4',
  secondary:
    'border border-field-line bg-surface text-ink hover:bg-canvas disabled:border-line disabled:bg-canvas disabled:text-ink-4',
  /* Destructivo contorneado: la única acción rellena de una vista sigue siendo la primaria. */
  peligro:
    'border border-busy-ink/50 bg-surface text-busy-ink hover:bg-busy-bg disabled:border-line disabled:bg-canvas disabled:text-ink-4',
  ghost: 'text-ink-2 hover:bg-canvas disabled:text-ink-4',
};

const TAMANOS = {
  52: 'h-13 px-5 text-[15px] font-semibold',
  44: 'h-11 px-4 text-sm font-medium',
  40: 'h-10 px-3 text-[13px] font-medium',
};

export default function Button({
  variante = 'secondary',
  tamano = 44,
  className,
  children,
  type = 'button',
  ...resto
}) {
  return (
    <button
      type={type}
      className={cx(BASE, VARIANTES[variante], TAMANOS[tamano], className)}
      {...resto}
    >
      {children}
    </button>
  );
}
