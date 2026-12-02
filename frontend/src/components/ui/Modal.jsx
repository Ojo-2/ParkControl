import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import Button from './Button.jsx';

/**
 * Modal — diálogo accesible sobre una capa de fondo.
 * Escape y clic en el fondo lo cierran; el foco entra al título al montar.
 *
 * Props:
 *   titulo        — texto del encabezado (aria-labelledby)
 *   onCerrar      — callback para cerrar el diálogo
 *   children      — contenido
 *   className     — clases extra para la tarjeta
 */
export default function Modal({ titulo, onCerrar, children, className }) {
  const refTitulo = useRef(null);

  useEffect(() => {
    refTitulo.current?.focus();

    function alPulsarEscape(evento) {
      if (evento.key === 'Escape') onCerrar?.();
    }
    window.addEventListener('keydown', alPulsarEscape);
    return () => window.removeEventListener('keydown', alPulsarEscape);
  }, [onCerrar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onClick={onCerrar}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        className="w-full max-w-[448px] rounded-card border border-line bg-surface p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="modal-titulo"
            ref={refTitulo}
            tabIndex={-1}
            className="text-lg font-bold tracking-[-0.01em] text-ink outline-none"
          >
            {titulo}
          </h2>
          <Button
            variante="ghost"
            tamano={40}
            className="px-2"
            onClick={onCerrar}
            aria-label="Cerrar diálogo"
          >
            <X size={16} aria-hidden="true" />
          </Button>
        </div>

        <div className={className ?? 'mt-4'}>{children}</div>
      </div>
    </div>
  );
}
