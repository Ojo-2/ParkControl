import BarraNavegacion from './components/BarraNavegacion.jsx';
import Login from './views/Login.jsx';
import Operacion from './views/Operacion.jsx';
import Reportes from './views/Reportes.jsx';
import Tarifas from './views/Tarifas.jsx';
import Administracion from './views/Administracion.jsx';
import Suscripciones from './views/Suscripciones.jsx';
import SinPermiso from './views/SinPermiso.jsx';
import { useSesion } from './hooks/useSesion.js';
import { useRuta } from './hooks/useRuta.js';
import { VISTAS, VISTA_INICIAL, puedeVer } from './lib/rutas.js';

const CONTENIDO = {
  [VISTAS.CAJA]:           Operacion,
  [VISTAS.REPORTES]:       Reportes,
  [VISTAS.TARIFAS]:        Tarifas,
  [VISTAS.SUSCRIPCIONES]:  Suscripciones,
  [VISTAS.ADMINISTRACION]: Administracion,
};

/**
 * Composición de la aplicación: sesión, barra de navegación y la vista activa.
 *
 * Sin sesión se muestra sólo el acceso. Con sesión, la vista sale del hash; si
 * el hash está vacío o no es una vista conocida se abre la vista inicial del
 * rol, y si el rol no alcanza esa vista se muestra el aviso de área
 * restringida en lugar de una pantalla vacía.
 */
export default function App() {
  const { usuario, cerrarSesion } = useSesion();
  const { vista, irA } = useRuta();

  if (!usuario) return <Login />;

  const vistaActiva = vista || VISTA_INICIAL[usuario.rol] || VISTAS.CAJA;
  const autorizada = puedeVer(usuario, vistaActiva);
  const Vista = CONTENIDO[vistaActiva] ?? Operacion;

  return (
    <div className="min-h-svh">
      <BarraNavegacion
        usuario={usuario}
        vista={vistaActiva}
        onNavegar={irA}
        onSalir={() => {
          irA('');
          cerrarSesion();
        }}
      />

      <main className="mx-auto w-full max-w-[1600px] px-4 pb-10 pt-4 sm:px-6">
        {autorizada ? (
          <Vista />
        ) : (
          <SinPermiso rol={usuario.rol} onIrACaja={() => irA(VISTAS.CAJA)} />
        )}
      </main>
    </div>
  );
}
