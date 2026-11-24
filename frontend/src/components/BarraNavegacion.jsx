import { useRef, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import MenuMovil from './MenuMovil.jsx';
import { destinosPara, hashDeVista } from '../lib/rutas.js';
import { ETIQUETA_ROL } from '../lib/dominio.js';
import { cx } from '../lib/cx.js';

/**
 * Barra de navegación superior de la aplicación autenticada.
 *
 * Escritorio (≥1024px): marca, destinos, identidad con rol y salida en una
 * sola fila de 64px. Por debajo: marca, salida y un botón hamburguesa de 44px
 * que despliega el menú y devuelve el foco al cerrarlo con Escape.
 *
 * El destino activo se marca con el azul de la marca, un subrayado y
 * aria-current. Nunca se convierte en botón primario: la acción primaria de
 * cada vista es única.
 */
export default function BarraNavegacion({ usuario, vista, onNavegar, onSalir }) {
  const [abierto, setAbierto] = useState(false);
  const botonMenu = useRef(null);
  const destinos = destinosPara(usuario);

  function cerrarMenu(devolverFoco = true) {
    setAbierto(false);
    if (devolverFoco) {
      requestAnimationFrame(() => botonMenu.current?.focus());
    }
  }

  function navegar(evento, destino) {
    evento.preventDefault();
    onNavegar(destino);
    if (abierto) cerrarMenu();
  }

  function alTeclear(evento) {
    if (evento.key === 'Escape' && abierto) {
      evento.stopPropagation();
      cerrarMenu();
    }
  }

  return (
    <header onKeyDown={alTeclear} className="border-b border-line bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        <h1 className="min-w-0 truncate text-lg font-bold tracking-[-0.01em] text-ink">
          ParkControl
        </h1>

        <nav aria-label="Navegación principal" className="hidden min-w-0 lg:block">
          <ul className="flex items-stretch gap-0.5">
            {destinos.map((destino) => {
              const activo = vista === destino.id;
              const Icono = destino.icono;

              return (
                <li key={destino.id}>
                  <a
                    href={hashDeVista(destino.id)}
                    aria-current={activo ? 'page' : undefined}
                    onClick={(evento) => navegar(evento, destino.id)}
                    className={cx(
                      'relative flex h-16 items-center gap-2 px-3 text-sm transition-colors',
                      activo
                        ? 'font-semibold text-brand'
                        : 'font-medium text-ink-3 hover:text-ink',
                    )}
                  >
                    <Icono
                      size={16}
                      aria-hidden="true"
                      className={cx('shrink-0', activo ? 'text-brand' : 'text-ink-4')}
                    />
                    <span className="whitespace-nowrap">
                      {destino.etiquetaBarra ?? destino.etiqueta}
                    </span>
                    {activo && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-brand"
                      />
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-[13px] font-medium text-ink-2">{usuario.nombre}</p>
            <p className="text-xs text-ink-4">{ETIQUETA_ROL[usuario.rol] ?? usuario.rol}</p>
          </div>

          <button
            type="button"
            onClick={onSalir}
            aria-label="Salir"
            className="inline-flex h-11 items-center gap-2 rounded-control px-2.5 text-sm font-medium text-ink-2 transition-colors hover:bg-canvas sm:px-3"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Salir</span>
          </button>

          <button
            ref={botonMenu}
            type="button"
            onClick={() => (abierto ? cerrarMenu() : setAbierto(true))}
            aria-expanded={abierto}
            aria-controls="menu-principal"
            aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-field-line text-ink transition-colors hover:bg-canvas lg:hidden"
          >
            {abierto ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <Menu size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {abierto && (
        <MenuMovil
          id="menu-principal"
          usuario={usuario}
          vista={vista}
          destinos={destinos}
          onNavegar={navegar}
          onSalir={onSalir}
        />
      )}
    </header>
  );
}
