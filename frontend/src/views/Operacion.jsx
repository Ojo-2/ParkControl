import { useRef, useState } from 'react';
import { LogIn, LogOut, LogOut as CerrarIcon } from 'lucide-react';
import Pestanas from '../components/ui/Pestanas.jsx';
import PanelEntrada from '../components/PanelEntrada.jsx';
import PanelSalida from '../components/PanelSalida.jsx';
import TableroCajones from '../components/TableroCajones.jsx';
import ModalArqueo from '../components/ModalArqueo.jsx';
import Button from '../components/ui/Button.jsx';
import { useMapaCajones } from '../hooks/useMapaCajones.js';

const TABS = [
  { id: 'entrada', etiqueta: 'Registrar entrada', icono: LogIn },
  { id: 'salida', etiqueta: 'Cobrar salida', icono: LogOut },
];

export default function Operacion() {
  const [tab, setTab] = useState('entrada');
  const { pisos, cargando, error, actualizadoEn, recargar } = useMapaCajones();
  const recargarTarifas = useRef(null);

  // Cierre de caja
  const [mostrarArqueo, setMostrarArqueo] = useState(false);
  const [inicioTurno, setInicioTurno]     = useState(() => {
    // Recuperar desde localStorage para persistir entre recargas
    return localStorage.getItem('pc_inicio_turno') ?? new Date().toISOString();
  });

  function cambiarTab(siguiente) {
    setTab(siguiente);
    if (siguiente === 'salida') recargarTarifas.current?.();
  }

  function confirmarCierre() {
    // Reiniciar el turno
    const nuevaFecha = new Date().toISOString();
    setInicioTurno(nuevaFecha);
    localStorage.setItem('pc_inicio_turno', nuevaFecha);
    setMostrarArqueo(false);
  }

  return (
    <>
      {/* Encabezado con botón de cierre de caja */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <Pestanas
          items={TABS}
          activa={tab}
          onCambiar={cambiarTab}
          ariaLabel="Operaciones de caja"
          panelId="panel-operaciones"
        />
        <Button
          tamano={44}
          onClick={() => setMostrarArqueo(true)}
          className="shrink-0"
          aria-label="Cierre de caja"
          title="Cierre de caja / Arqueo de turno"
        >
          <CerrarIcon size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Cierre de caja</span>
        </Button>
      </div>

      <div className="grid gap-4 wide:grid-cols-[368px_minmax(0,1fr)] wide:items-start">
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
            <PanelSalida
              pisos={pisos}
              onPagado={recargar}
              onListo={(fn) => { recargarTarifas.current = fn; }}
            />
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

      {mostrarArqueo && (
        <ModalArqueo
          inicioTurno={inicioTurno}
          onCerrar={() => setMostrarArqueo(false)}
          onConfirmar={confirmarCierre}
        />
      )}
    </>
  );
}
