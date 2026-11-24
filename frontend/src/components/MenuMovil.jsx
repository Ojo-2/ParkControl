import { LogOut } from 'lucide-react';
import Button from './ui/Button.jsx';
import { ETIQUETA_ROL } from '../lib/dominio.js';
import { hashDeVista } from '../lib/rutas.js';
import { cx } from '../lib/cx.js';

/**
 * Panel desplegable del menú en teléfono y tablet retrato. Se monta sólo
 * cuando está abierto; los destinos conservan el orden y las etiquetas
 * completas de la barra de escritorio.
 */
export default function MenuMovil({ id, usuario, vista, destinos, onNavegar, onSalir }) {
  return (
    <div id={id} className="border-b border-line bg-surface lg:hidden">
      <nav
        aria-label="Navegación principal"
        className="mx-auto w-full max-w-[1600px] px-4 py-2 sm:px-6"
      >
        <ul className="flex flex-col">
          {destinos.map((destino) => {
            const activo = vista === destino.id;
            const Icono = destino.icono;

            return (
              <li key={destino.id}>
                <a
                  href={hashDeVista(destino.id)}
                  aria-current={activo ? 'page' : undefined}
                  onClick={(evento) => onNavegar(evento, destino.id)}
                  className={cx(
                    'flex min-h-12 items-center gap-2.5 rounded-control px-2 text-sm transition-colors',
                    activo
                      ? 'bg-canvas font-semibold text-brand'
                      : 'font-medium text-ink-2 hover:bg-canvas',
                  )}
                >
                  <Icono
                    size={17}
                    aria-hidden="true"
                    className={cx('shrink-0', activo ? 'text-brand' : 'text-ink-4')}
                  />
                  {destino.etiqueta}
                </a>
              </li>
            );
          })}
        </ul>

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-line-soft pt-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{usuario.nombre}</p>
            <p className="truncate text-xs text-ink-3">
              {ETIQUETA_ROL[usuario.rol] ?? usuario.rol} · {usuario.usuario}
            </p>
          </div>
          <Button variante="secondary" tamano={44} onClick={onSalir}>
            <LogOut size={16} aria-hidden="true" />
            Salir
          </Button>
        </div>
      </nav>
    </div>
  );
}
