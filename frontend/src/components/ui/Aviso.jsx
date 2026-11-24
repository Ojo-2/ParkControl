import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cx } from '../../lib/cx.js';

const TONOS = {
  error: {
    icono: AlertCircle,
    clases: 'border-busy-ink/30 bg-busy-bg text-busy-ink',
    rol: 'alert',
    vivo: 'assertive',
  },
  exito: {
    icono: CheckCircle2,
    clases: 'border-free-ink/30 bg-free-bg text-free-ink',
    rol: 'status',
    vivo: 'polite',
  },
  atencion: {
    icono: Info,
    clases: 'border-maint-ink/30 bg-maint-bg text-maint-ink',
    rol: 'status',
    vivo: 'polite',
  },
};

/**
 * Mensaje en línea. Los errores se anuncian como alerta y el resto como estado,
 * para que un lector de pantalla no tenga que descubrirlos navegando.
 */
export default function Aviso({ tono = 'error', id, children, className }) {
  const config = TONOS[tono] ?? TONOS.error;
  const Icono = config.icono;

  return (
    <div
      id={id}
      role={config.rol}
      aria-live={config.vivo}
      className={cx(
        'flex items-start gap-2 rounded-control border px-3 py-2 text-[13px] leading-5',
        config.clases,
        className,
      )}
    >
      <Icono size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
