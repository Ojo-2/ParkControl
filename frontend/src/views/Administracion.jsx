import { useEffect, useRef, useState } from 'react';
import { Boxes, Building2, Plus, Users } from 'lucide-react';
import Pestanas from '../components/ui/Pestanas.jsx';
import Button from '../components/ui/Button.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { TextField } from '../components/ui/Campos.jsx';
import TablaCajones from '../components/administracion/TablaCajones.jsx';
import TablaUsuarios from '../components/administracion/TablaUsuarios.jsx';
import FormularioCajon from '../components/administracion/FormularioCajon.jsx';
import FormularioUsuario from '../components/administracion/FormularioUsuario.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { useSesion } from '../hooks/useSesion.js';
import { getMapaCajones, getUsuarios, getPisos, crearPiso } from '../services/api.js';

const MAX_PISOS = 10;

const TABS = [
  { id: 'cajones',  etiqueta: 'Cajones',  icono: Boxes      },
  { id: 'pisos',    etiqueta: 'Pisos',    icono: Building2  },
  { id: 'usuarios', etiqueta: 'Usuarios', icono: Users      },
];

// ---------------------------------------------------------------------------
// Sub-componente: formulario de nuevo piso
// ---------------------------------------------------------------------------
function FormularioPiso({ totalActual, onCreado, onCancelar }) {
  const [nombre,   setNombre]   = useState('');
  const [error,    setError]    = useState('');
  const [errorG,   setErrorG]   = useState('');
  const [enviando, setEnviando] = useState(false);

  const limite = totalActual >= MAX_PISOS;

  async function guardar(e) {
    e.preventDefault();
    if (!nombre.trim()) { setError('El nombre del piso es requerido.'); return; }
    if (nombre.trim().length < 2) { setError('Al menos 2 caracteres.'); return; }

    setEnviando(true); setErrorG('');
    try {
      const nuevo = await crearPiso({ nombre: nombre.trim() });
      onCreado(nuevo);
    } catch (err) { setErrorG(err.message); }
    finally { setEnviando(false); }
  }

  if (limite) {
    return (
      <div className="mt-3 rounded-control border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-sm font-medium text-amber-700">
          Se ha alcanzado el límite de {MAX_PISOS} pisos. No se pueden crear más niveles.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={guardar} noValidate className="mt-3 rounded-control border border-line-soft bg-canvas p-3">
      <p className="text-sm font-semibold text-ink">Nuevo piso</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
        <TextField
          id="piso-nombre"
          etiqueta="Nombre del piso"
          value={nombre}
          onChange={(e) => { setNombre(e.target.value); if (error) setError(''); if (errorG) setErrorG(''); }}
          error={error}
          maxLength={40}
          placeholder="Ej. Nivel 2, Sótano A"
          className="flex-1"
          autoComplete="off"
          autoFocus
          hint={`Pisos actuales: ${totalActual} / ${MAX_PISOS}`}
        />
        <div className="flex gap-2 sm:pb-0">
          <Button tamano={44} type="button" onClick={onCancelar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" variante="primary" tamano={44} disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Guardando…' : 'Crear piso'}
          </Button>
        </div>
      </div>
      {errorG && <Aviso className="mt-3">{errorG}</Aviso>}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Sub-componente: tabla de pisos
// ---------------------------------------------------------------------------
function TablaPisos({ pisos, cargando }) {
  if (cargando) return <p className="mt-4 text-sm text-ink-3">Cargando pisos…</p>;
  if (!pisos || pisos.length === 0) {
    return <p className="mt-4 text-sm text-ink-3">Sin pisos registrados.</p>;
  }

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line-soft text-left text-xs font-semibold uppercase tracking-wider text-ink-3">
            <th className="pb-2 pr-4">Nombre</th>
            <th className="pb-2 pr-4">ID</th>
            <th className="pb-2 pr-4">Estado</th>
            <th className="pb-2 text-right">
              {pisos.length} / {MAX_PISOS}
            </th>
          </tr>
        </thead>
        <tbody>
          {pisos.map((piso) => (
            <tr key={piso.id} className="border-b border-line-soft last:border-0">
              <td className="py-2.5 pr-4 font-medium text-ink">{piso.nombre}</td>
              <td className="py-2.5 pr-4 font-mono text-xs text-ink-3">{piso.id}</td>
              <td className="py-2.5 pr-4">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  piso.estado === 'ACTIVO'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-500'
                }`}>
                  {piso.estado}
                </span>
              </td>
              <td />
            </tr>
          ))}
        </tbody>
      </table>

      {/* Barra de capacidad */}
      <div className="mt-3 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-soft">
          <div
            className={`h-full rounded-full transition-all ${
              pisos.length >= MAX_PISOS ? 'bg-red-400' : 'bg-brand'
            }`}
            style={{ width: `${(pisos.length / MAX_PISOS) * 100}%` }}
          />
        </div>
        <span className={`text-xs font-medium tabular-nums ${pisos.length >= MAX_PISOS ? 'text-red-600' : 'text-ink-3'}`}>
          {pisos.length} / {MAX_PISOS} pisos
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vista principal
// ---------------------------------------------------------------------------
export default function Administracion() {
  const { usuario } = useSesion();
  const [tab,     setTab]     = useState('cajones');
  const [creando, setCreando] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const refTitulo = useRef(null);

  const cajones  = useRecurso(() => getMapaCajones());
  const usuarios = useRecurso(() => getUsuarios());
  const pisosList = useRecurso(() => getPisos());

  useEffect(() => { refTitulo.current?.focus(); }, []);

  const pisos   = cajones.datos ?? [];   // pisos con cajones (para FormularioCajon y TablaCajones)
  const cuentas = usuarios.datos ?? [];
  const listaPisos = pisosList.datos ?? []; // pisos planos (para TablaPisos)

  const esCajones  = tab === 'cajones';
  const esPisos    = tab === 'pisos';
  const esUsuarios = tab === 'usuarios';

  function cambiarTab(destino) { setTab(destino); setCreando(false); }
  function anunciar(mensaje)   { setAnuncio(mensaje); }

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

  async function pisoCreado(nuevo) {
    setCreando(false);
    anunciar(`Piso "${nuevo.nombre}" creado.`);
    await pisosList.recargar();
    await cajones.recargar(); // actualizar la lista de pisos en FormularioCajon también
  }

  // Etiqueta del botón "Crear …" según la tab activa
  const etiquetaCrear = esCajones ? 'Crear cajón' : esPisos ? 'Crear piso' : 'Crear cuenta';
  const puedeCrear = !(esPisos && listaPisos.length >= MAX_PISOS);

  const errorActual = esCajones ? cajones.error : esPisos ? pisosList.error : usuarios.error;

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
            Altas, bajas y estado operativo de cajones, pisos y cuentas
          </p>
        </div>

        <Button
          variante="primary"
          tamano={52}
          onClick={() => setCreando((actual) => !actual)}
          aria-expanded={creando}
          aria-controls="formulario-alta"
          disabled={!puedeCrear}
          title={!puedeCrear ? `Límite de ${MAX_PISOS} pisos alcanzado` : undefined}
        >
          <Plus size={16} aria-hidden="true" />
          {etiquetaCrear}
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

        {errorActual && (
          <Aviso className="mt-3">
            {errorActual}{' '}
            <button
              type="button"
              onClick={() => esCajones ? cajones.recargar() : esPisos ? pisosList.recargar() : usuarios.recargar()}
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
          {/* ── Formularios de alta ── */}
          {creando && (
            <div id="formulario-alta">
              {esCajones && (
                <FormularioCajon
                  pisos={pisos}
                  onCreado={cajonCreado}
                  onCancelar={() => setCreando(false)}
                />
              )}
              {esPisos && (
                <FormularioPiso
                  totalActual={listaPisos.length}
                  onCreado={pisoCreado}
                  onCancelar={() => setCreando(false)}
                />
              )}
              {esUsuarios && (
                <FormularioUsuario
                  onCreado={usuarioCreado}
                  onCancelar={() => setCreando(false)}
                />
              )}
            </div>
          )}

          {/* ── Contenido por tab ── */}
          <div className="mt-3" hidden={!esCajones}>
            <TablaCajones
              pisos={pisos}
              cargando={cajones.cargando && !cajones.datos}
              onRecargar={cajones.recargar}
              onAnuncio={anunciar}
            />
          </div>

          <div className="mt-3" hidden={!esPisos}>
            <TablaPisos
              pisos={listaPisos}
              cargando={pisosList.cargando && !pisosList.datos}
            />
          </div>

          <div className="mt-3" hidden={!esUsuarios}>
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
