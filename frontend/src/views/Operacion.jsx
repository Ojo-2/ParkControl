import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import Pestanas from '../components/ui/Pestanas.jsx';
import PanelEntrada from '../components/PanelEntrada.jsx';
import PanelSalida from '../components/PanelSalida.jsx';
import TableroCajones from '../components/TableroCajones.jsx';
import { useMapaCajones } from '../hooks/useMapaCajones.js';

const TABS = [
  { id: 'entrada', etiqueta: 'Registrar entrada', icono: LogIn },
  { id: 'salida', etiqueta: 'Cobrar salida', icono: LogOut },
];

/**
 * Caja: las dos operaciones del turno y el tablero de ocupación.
 * El tablero es una franja bajo la operación y, a partir de 1440px, la
 * columna izquierda; el orden del DOM no cambia (primero la tarea).
 */
export default function Operacion() {
  const [tab, setTab] = useState('entrada');
  const { pisos, cargando, error, actualizadoEn, recargar } = useMapaCajones();

  return (
    <>
      <Pestanas
        items={TABS}
        activa={tab}
        onCambiar={setTab}
        ariaLabel="Operaciones de caja"
        panelId="panel-operaciones"
      />

      <div className="mt-4 grid gap-4 wide:grid-cols-[368px_minmax(0,1fr)] wide:items-start">
        <div
          id="panel-operaciones"
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="min-w-0 wide:col-start-2 wide:row-start-1"
        >
          <div hidden={tab !== 'entrada'}>
            <PanelEntrada pisos={pisos} cargandoTablero={cargando} onRegistrado={recargar} />
          </div>
          <div hidden={tab !== 'salida'}>
            <PanelSalida pisos={pisos} onPagado={recargar} />
          </div>
        </div>

        <div className="min-w-0 wide:col-start-1 wide:row-start-1">
          <TableroCajones
            pisos={pisos}
            cargando={cargando}
            error={error}
            actualizadoEn={actualizadoEn}
            onRecargar={recargar}
          />
        </div>
      </div>
    </>
  );
}
