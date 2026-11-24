import { ShieldAlert } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { ETIQUETA_ROL } from '../lib/dominio.js';

/**
 * Se muestra cuando una cuenta abre una vista que su rol no permite. Explica
 * el motivo y ofrece la salida, en lugar de dejar la pantalla vacía.
 */
export default function SinPermiso({ rol, onIrACaja }) {
  return (
    <section
      aria-labelledby="sin-permiso-titulo"
      className="mx-auto w-full max-w-[560px] rounded-card border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-maint-ink" />
        <div className="min-w-0">
          <h2 id="sin-permiso-titulo" className="text-base font-semibold text-ink">
            Área restringida
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-3">
            Esta vista requiere rol de Administrador. Tu cuenta tiene el rol{' '}
            {ETIQUETA_ROL[rol] ?? rol}.
          </p>
        </div>
      </div>

      <Button variante="primary" tamano={52} className="mt-5 w-full sm:w-auto" onClick={onIrACaja}>
        Ir a Caja
      </Button>
    </section>
  );
}
