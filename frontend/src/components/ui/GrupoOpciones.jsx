import { useRef } from 'react';
import { Check } from 'lucide-react';
import { cx } from '../../lib/cx.js';

/**
 * Grupo de opciones exclusivas con semántica role="radiogroup"/"radio".
 * El estado activo se comunica con borde azul + glifo, nunca sólo con color.
 * Las flechas, Home y End mueven la selección como en un radiogroup nativo.
 */
export default function GrupoOpciones({
  id,
  etiqueta,
  valor,
  onCambiar,
  opciones,
  forma = 'tarjeta',
  deshabilitado = false,
  className,
}) {
  const refs = useRef([]);
  const indiceActivo = opciones.findIndex((opcion) => opcion.valor === valor);

  function mover(destino) {
    const siguiente = (destino + opciones.length) % opciones.length;
    onCambiar(opciones[siguiente].valor);
    refs.current[siguiente]?.focus();
  }

  function alTeclear(evento, indice) {
    switch (evento.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        evento.preventDefault();
        mover(indice + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        evento.preventDefault();
        mover(indice - 1);
        break;
      case 'Home':
        evento.preventDefault();
        mover(0);
        break;
      case 'End':
        evento.preventDefault();
        mover(opciones.length - 1);
        break;
      default:
        break;
    }
  }

  return (
    <div className={className}>
      <span id={id} className="block text-[13px] font-medium leading-[18px] text-ink-2">
        {etiqueta}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className={cx('mt-2 grid gap-2', opciones.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}
      >
        {opciones.map((opcion, indice) => {
          const activo = opcion.valor === valor;
          const Icono = opcion.icono;
          const enfocable = indiceActivo === -1 ? indice === 0 : activo;

          return (
            <button
              key={opcion.valor}
              ref={(el) => {
                refs.current[indice] = el;
              }}
              type="button"
              role="radio"
              aria-checked={activo}
              tabIndex={enfocable ? 0 : -1}
              disabled={deshabilitado}
              onClick={() => onCambiar(opcion.valor)}
              onKeyDown={(evento) => alTeclear(evento, indice)}
              className={cx(
                'relative flex items-center justify-center gap-2 rounded-control border px-2 text-[13px] font-medium transition-colors',
                forma === 'tarjeta' ? 'min-h-16 flex-col gap-1.5 py-2' : 'h-11',
                deshabilitado
                  ? 'cursor-not-allowed border-line bg-canvas text-ink-4'
                  : activo
                    ? 'border-brand bg-brand/5 text-ink ring-1 ring-brand ring-inset'
                    : 'border-field-line bg-surface text-ink-2 hover:bg-canvas',
              )}
            >
              {forma === 'fila' && (
                <span
                  aria-hidden="true"
                  className={cx(
                    'relative h-[18px] w-[18px] shrink-0 rounded-full border-2 bg-surface',
                    deshabilitado
                      ? 'border-line'
                      : activo
                        ? 'border-brand after:absolute after:inset-0.5 after:rounded-full after:bg-brand'
                        : 'border-ink-4',
                  )}
                />
              )}
              {Icono && (
                <Icono
                  size={18}
                  aria-hidden="true"
                  className={activo ? 'text-brand' : deshabilitado ? 'text-ink-4' : 'text-ink-4'}
                />
              )}
              <span>{opcion.etiqueta}</span>
              {activo && !deshabilitado && forma === 'tarjeta' && (
                <Check size={13} aria-hidden="true" className="absolute right-1.5 top-1.5 text-brand" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
