import { useEffect, useRef, useState } from 'react';
import { Boxes, Plus, Users } from 'lucide-react';
import Pestanas from '../components/ui/Pestanas.jsx';
import Button from '../components/ui/Button.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import TablaCajones from '../components/administracion/TablaCajones.jsx';
import TablaUsuarios from '../components/administracion/TablaUsuarios.jsx';
import FormularioCajon from '../components/administracion/FormularioCajon.jsx';
import FormularioUsuario from '../components/administracion/FormularioUsuario.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { useSesion } from '../hooks/useSesion.js';
import { getMapaCajones, getUsuarios } from '../services/api.js';

const TABS = [
  { id: 'cajones', etiqueta: 'Cajones', icono: Boxes },
  { id: 'usuarios', etiqueta: 'Usuarios', icono: Users },
];

/**
 * Administración de la infraestructura y de las cuentas del personal.
 *
 * Las dos listas se cargan al entrar para que cambiar de pestaña sea
 * inmediato. El alta vive en un formulario plegable encima de la tabla: nunca
 * hay formularios vacíos permanentes junto a los datos.
 */
export default function Administracion() {
  const { usuario } = useSesion();
  const [tab, setTab] = useState('cajones');
  const [creando, setCreando] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const refTitulo = useRef(null);

  const cajones = useRecurso(() => getMapaCajones());
  const usuarios = useRecurso(() => getUsuarios());

  useEffect(() => {
    refTitulo.current?.focus();
  }, []);

  const pisos = cajones.datos ?? [];
  const cuentas = usuarios.datos ?? [];

  function cambiarTab(destino) {
    setTab(destino);
    setCreando(false);
  }

  function anunciar(mensaje) {
    setAnuncio(mensaje);
  }

  async function cajonCreado(nuevo) {
    setCreando(false);
    anunciar(`Cajón ${nuevo.codigo} creado.`);
    await cajones.recargar();
  }

  async function usuarioCreado(nuevo) {
    setCreando(false);
    anunciar(`Cuenta de ${nuevo.nombre} creada.`);
    await usuarios.recargar();
  }

  const esCajones = tab === 'cajones';
  const error = esCajones ? cajones.error : usuarios.error;

  return (
    <section aria-labelledby="administracion-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="administracion-titulo"
            ref={refTitulo}
            tabIndex={-1}
            className="text-lg font-semibold tracking-[-0.01em] text-ink outline-none"
          >
            Administración
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            Altas, bajas y estado operativo de cajones y cuentas
          </p>
        </div>

        <Button
          variante="primary"
          tamano={52}
          onClick={() => setCreando((actual) => !actual)}
          aria-expanded={creando}
          aria-controls="formulario-alta"
        >
          <Plus size={16} aria-hidden="true" />
          {esCajones ? 'Crear cajón' : 'Crear cuenta'}
        </Button>
      </div>

      <div className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <Pestanas
          items={TABS}
          activa={tab}
          onCambiar={cambiarTab}
          ariaLabel="Administración"
          panelId="panel-administracion"
        />

        {error && (
          <Aviso className="mt-3">
            {error}{' '}
            <button
              type="button"
              onClick={() => (esCajones ? cajones.recargar() : usuarios.recargar())}
              className="font-semibold underline underline-offset-2"
            >
              Reintentar
            </button>
          </Aviso>
        )}

        <div
          id="panel-administracion"
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="mt-2"
        >
          {creando && (
            <div id="formulario-alta">
              {esCajones ? (
                <FormularioCajon
                  pisos={pisos}
                  onCreado={cajonCreado}
                  onCancelar={() => setCreando(false)}
                />
              ) : (
                <FormularioUsuario
                  onCreado={usuarioCreado}
                  onCancelar={() => setCreando(false)}
                />
              )}
            </div>
          )}

          <div className="mt-3" hidden={!esCajones}>
            <TablaCajones
              pisos={pisos}
              cargando={cajones.cargando && !cajones.datos}
              onRecargar={cajones.recargar}
              onAnuncio={anunciar}
            />
          </div>

          <div className="mt-3" hidden={esCajones}>
            <TablaUsuarios
              usuarios={cuentas}
              sesion={usuario}
              cargando={usuarios.cargando && !usuarios.datos}
              onRecargar={usuarios.recargar}
              onAnuncio={anunciar}
            />
          </div>
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </section>
  );
}
