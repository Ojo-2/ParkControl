import { useMemo, useState } from 'react';
import { Plus, RefreshCw, UserCheck } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { TextField } from '../components/ui/Campos.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { getSuscripciones, crearSuscripcion, renovarSuscripcion } from '../services/api.js';
import { ETIQUETA_PLAN, TIPO_PLAN } from '../lib/dominio.js';
import { fechaCorta, moneda } from '../lib/formato.js';

// ---------------------------------------------------------------------------
// Helpers de fecha
// ---------------------------------------------------------------------------

/** Hoy en formato YYYY-MM-DD (hora local). */
function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Suma `meses` meses a una fecha ISO YYYY-MM-DD.
 * Preserva el día si es válido; si no, usa el último día del mes resultado.
 */
function sumarMeses(isoFecha, meses) {
  const d = new Date(isoFecha + 'T12:00:00');
  d.setMonth(d.getMonth() + meses);
  return d.toISOString().slice(0, 10);
}

/** Calcula la fecha de vencimiento según el plan y la cantidad de períodos. */
function calcularVencimiento(fechaInicio, tipoPlan, cantidad) {
  if (!fechaInicio) return '';
  const n = Number(cantidad) || 1;
  if (tipoPlan === TIPO_PLAN.MENSUAL)     return sumarMeses(fechaInicio, n);
  if (tipoPlan === TIPO_PLAN.TRIMESTRAL)  return sumarMeses(fechaInicio, n * 3);
  if (tipoPlan === TIPO_PLAN.ANUAL)       return sumarMeses(fechaInicio, 12);
  return '';
}

/** Opciones de cantidad según el plan. */
function opcionesCantidad(tipoPlan) {
  if (tipoPlan === TIPO_PLAN.MENSUAL)    return Array.from({ length: 11 }, (_, i) => i + 1);
  if (tipoPlan === TIPO_PLAN.TRIMESTRAL) return [1, 2, 3];
  return [];  // ANUAL: siempre 1 año, sin selector
}

// ---------------------------------------------------------------------------
// Badge de estado
// ---------------------------------------------------------------------------
function BadgeEstado({ sub }) {
  const hoy   = new Date();
  const vence = new Date(sub.fechaVencimiento);
  if (!sub.activa)              return <span className="rounded-full bg-slate-100   px-2 py-0.5 text-xs font-medium text-slate-500">Inactiva</span>;
  if (vence < hoy)              return <span className="rounded-full bg-red-100     px-2 py-0.5 text-xs font-medium text-red-700">Vencida</span>;
  const dias = Math.ceil((vence - hoy) / 86400000);
  if (dias <= 7)                return <span className="rounded-full bg-amber-100   px-2 py-0.5 text-xs font-medium text-amber-700">Vence en {dias}d</span>;
  return                               <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">Vigente</span>;
}

// ---------------------------------------------------------------------------
// Formulario de alta
// ---------------------------------------------------------------------------
const METODOS_COBRO = ['EFECTIVO', 'TARJETA'];
const TIPOS_VEHICULO = ['AUTOMOVIL', 'SUV', 'MOTOCICLETA'];
const ETIQUETA_TIPO  = { AUTOMOVIL: 'Automóvil', SUV: 'SUV / Camioneta', MOTOCICLETA: 'Motocicleta' };
const ETIQUETA_METODO = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta' };

function FormularioAlta({ onCreada, onCancelar }) {
  const hoy = hoyISO();

  const [nombre,      setNombre]      = useState('');
  const [telefono,    setTelefono]    = useState('');
  const [placa,       setPlaca]       = useState('');
  const [tipoVehiculo,setTipoVehiculo]= useState('AUTOMOVIL');
  const [montoPagado, setMontoPagado] = useState('');
  const [metodoCobro, setMetodoCobro] = useState('EFECTIVO');
  const [tipoPlan,    setTipoPlan]    = useState(TIPO_PLAN.MENSUAL);
  const [cantidad,    setCantidad]    = useState(1);
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [errores,     setErrores]     = useState({});
  const [errorG,      setErrorG]      = useState('');
  const [enviando,    setEnviando]    = useState(false);

  const opciones        = opcionesCantidad(tipoPlan);
  const esAnual         = tipoPlan === TIPO_PLAN.ANUAL;
  const fechaVencimiento = useMemo(
    () => calcularVencimiento(fechaInicio, tipoPlan, esAnual ? 1 : cantidad),
    [fechaInicio, tipoPlan, cantidad, esAnual],
  );

  function limpiarError(campo) {
    if (errores[campo]) setErrores((p) => { const n = { ...p }; delete n[campo]; return n; });
    if (errorG) setErrorG('');
  }

  function alCambiarPlan(nuevo) {
    setTipoPlan(nuevo);
    setCantidad(1);  // reiniciar cantidad al cambiar plan
    limpiarError('tipoPlan');
  }

  function validar() {
    const e = {};
    if (!nombre.trim())      e.nombre      = 'El nombre es requerido.';
    if (!telefono.trim())    e.telefono    = 'El teléfono es requerido.';
    if (!placa.trim())       e.placa       = 'La placa es requerida.';
    if (!montoPagado || isNaN(Number(montoPagado)) || Number(montoPagado) < 0)
                             e.montoPagado = 'Ingresa un monto válido (≥ 0).';
    if (!fechaInicio)        e.fechaInicio = 'La fecha de inicio es requerida.';
    else if (fechaInicio < hoy) e.fechaInicio = 'La fecha de inicio no puede ser en el pasado.';
    return e;
  }

  async function guardar(e) {
    e.preventDefault();
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    setErrorG('');
    try {
      const nueva = await crearSuscripcion({
        nombre:           nombre.trim(),
        telefono:         telefono.trim(),
        placa:            placa.toUpperCase().replace(/[^A-Z0-9]/g, ''),
        tipoVehiculo,
        tipoPlan,
        cantidadPeriodos: esAnual ? 1 : Number(cantidad),
        fechaInicio:      fechaInicio + 'T00:00:00.000Z',
        fechaVencimiento: fechaVencimiento + 'T23:59:59.999Z',
        montoPagado:      Number(montoPagado),
        metodoCobro,
      });
      onCreada(nueva);
    } catch (err) { setErrorG(err.message); }
    finally { setEnviando(false); }
  }

  // Estilo reutilizable para <select> del formulario
  const selectCls = 'mt-2 h-13 w-full rounded-control border border-field-line bg-surface px-3.5 text-[15px] text-ink focus:outline-none focus:ring-2 focus:ring-brand';

  return (
    <form onSubmit={guardar} noValidate className="mt-3 rounded-control border border-line-soft bg-canvas p-4 space-y-4">
      <p className="text-sm font-semibold text-ink">Nueva suscripción</p>

      {/* Fila 1: nombre y teléfono */}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="sub-nombre" etiqueta="Nombre completo"
          value={nombre} onChange={(e) => { setNombre(e.target.value); limpiarError('nombre'); }}
          error={errores.nombre} maxLength={60} placeholder="Ej. Roberto Vega" autoComplete="name" />
        <TextField id="sub-tel" etiqueta="Teléfono"
          value={telefono} onChange={(e) => { setTelefono(e.target.value); limpiarError('telefono'); }}
          error={errores.telefono} maxLength={20} placeholder="5551234567" inputMode="tel" />
      </div>

      {/* Fila 2: placa y tipo de vehículo */}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="sub-placa" etiqueta="Placa" mono
          value={placa} onChange={(e) => { setPlaca(e.target.value.toUpperCase()); limpiarError('placa'); }}
          error={errores.placa} maxLength={10} placeholder="ABC123" />
        <div>
          <label htmlFor="sub-tipo" className="block text-[13px] font-medium leading-[18px] text-ink-2">Tipo de vehículo</label>
          <select id="sub-tipo" value={tipoVehiculo} onChange={(e) => setTipoVehiculo(e.target.value)} className={selectCls}>
            {TIPOS_VEHICULO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO[t]}</option>)}
          </select>
        </div>
      </div>

      {/* Fila 3: monto y método de cobro */}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="sub-monto" etiqueta="Monto cobrado (MXN)" type="number" inputMode="decimal"
          value={montoPagado} onChange={(e) => { setMontoPagado(e.target.value); limpiarError('montoPagado'); }}
          error={errores.montoPagado} min={0} step="0.01" placeholder="350.00" />
        <div>
          <label htmlFor="sub-metodo" className="block text-[13px] font-medium leading-[18px] text-ink-2">Método de cobro</label>
          <select id="sub-metodo" value={metodoCobro} onChange={(e) => setMetodoCobro(e.target.value)} className={selectCls}>
            {METODOS_COBRO.map((m) => <option key={m} value={m}>{ETIQUETA_METODO[m]}</option>)}
          </select>
        </div>
      </div>

      {/* Fila 4: plan y cantidad de períodos */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="sub-plan" className="block text-[13px] font-medium leading-[18px] text-ink-2">Tipo de plan</label>
          <select id="sub-plan" value={tipoPlan} onChange={(e) => alCambiarPlan(e.target.value)} className={selectCls}>
            {Object.values(TIPO_PLAN).map((p) => <option key={p} value={p}>{ETIQUETA_PLAN[p]}</option>)}
          </select>
        </div>

        {!esAnual && (
          <div>
            <label htmlFor="sub-cantidad" className="block text-[13px] font-medium leading-[18px] text-ink-2">
              {tipoPlan === TIPO_PLAN.MENSUAL ? 'Número de meses' : 'Número de trimestres'}
            </label>
            <select id="sub-cantidad" value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} className={selectCls}>
              {opciones.map((n) => (
                <option key={n} value={n}>
                  {n} {tipoPlan === TIPO_PLAN.MENSUAL ? (n === 1 ? 'mes' : 'meses') : (n === 1 ? 'trimestre' : 'trimestres')}
                </option>
              ))}
            </select>
          </div>
        )}

        {esAnual && (
          <div className="flex items-end pb-1">
            <p className="text-[13px] text-ink-3">Duración fija: <strong className="text-ink">1 año</strong></p>
          </div>
        )}

        {/* Fecha de inicio */}
        <TextField id="sub-inicio" etiqueta="Fecha de inicio" type="date"
          value={fechaInicio} min={hoy}
          onChange={(e) => { setFechaInicio(e.target.value); limpiarError('fechaInicio'); }}
          error={errores.fechaInicio} />
      </div>

      {/* Vencimiento calculado (solo lectura) */}
      {fechaVencimiento && (
        <div className="rounded-control border border-emerald-200 bg-emerald-50 px-4 py-3">
          <span className="text-[13px] font-medium text-emerald-700">
            Fecha de vencimiento calculada:&nbsp;
            <strong className="font-mono">{fechaVencimiento}</strong>
            {' · '}
            {esAnual ? '1 año' : tipoPlan === TIPO_PLAN.MENSUAL
              ? `${cantidad} mes${cantidad > 1 ? 'es' : ''}`
              : `${cantidad} trimestre${cantidad > 1 ? 's' : ''}`}
          </span>
        </div>
      )}

      {errorG && <Aviso>{errorG}</Aviso>}

      <div className="flex justify-end gap-2">
        <Button tamano={44} type="button" onClick={onCancelar} disabled={enviando}>Cancelar</Button>
        <Button type="submit" variante="primary" tamano={44} disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Guardando…' : 'Crear suscripción'}
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Vista principal
// ---------------------------------------------------------------------------
export default function Suscripciones() {
  const { datos, cargando, error, recargar } = useRecurso(() => getSuscripciones());
  const [creando,  setCreando]  = useState(false);
  const [anuncio,  setAnuncio]  = useState('');

  const lista = datos ?? [];

  async function renovar(sub) {
    // Renovar desde la fecha de vencimiento actual o desde hoy si ya venció
    const hoy = new Date();
    const vence = new Date(sub.fechaVencimiento);
    const base  = vence > hoy ? sub.fechaVencimiento.slice(0, 10) : hoyISO();
    const meses = sub.tipoPlan === TIPO_PLAN.MENSUAL    ? 1
                : sub.tipoPlan === TIPO_PLAN.TRIMESTRAL  ? 3
                : 12;
    const nuevaFecha = sumarMeses(base, meses) + 'T23:59:59.999Z';
    try {
      await renovarSuscripcion(sub.id, { fechaVencimiento: nuevaFecha, activa: true });
      setAnuncio(`${sub.nombre} renovado.`);
      recargar();
    } catch (e) { setAnuncio(e.message); }
  }

  function alCrear(nueva) {
    setCreando(false);
    setAnuncio(`Suscripción de ${nueva.nombre} creada.`);
    recargar();
  }

  const ETIQUETA_METODO = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta' };
  const ETIQUETA_TIPO   = { AUTOMOVIL: 'Auto', SUV: 'SUV', MOTOCICLETA: 'Moto' };

  return (
    <section aria-labelledby="subs-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="subs-titulo" className="text-lg font-semibold tracking-[-0.01em] text-ink">
            Clientes frecuentes
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">Suscripciones y abonados del estacionamiento</p>
        </div>
        <div className="flex gap-2">
          <Button tamano={44} onClick={() => recargar()} disabled={cargando} aria-label="Actualizar lista">
            <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} aria-hidden="true" />
          </Button>
          <Button variante="primary" tamano={52} onClick={() => setCreando((v) => !v)} aria-expanded={creando}>
            <Plus size={16} aria-hidden="true" />
            Nueva suscripción
          </Button>
        </div>
      </div>

      <div className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        {creando && <FormularioAlta onCreada={alCrear} onCancelar={() => setCreando(false)} />}
        {error && <Aviso className="mt-3">{error}</Aviso>}

        {!cargando && lista.length === 0 && !creando && (
          <div className="py-10 text-center">
            <UserCheck size={28} className="mx-auto text-ink-4" aria-hidden="true" />
            <p className="mt-2 text-sm text-ink-3">Sin suscripciones registradas.</p>
          </div>
        )}

        {lista.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line-soft text-left text-xs font-semibold uppercase tracking-wider text-ink-3">
                  <th className="pb-2 pr-3">Titular</th>
                  <th className="pb-2 pr-3">Placa</th>
                  <th className="pb-2 pr-3">Vehículo</th>
                  <th className="pb-2 pr-3">Plan</th>
                  <th className="pb-2 pr-3">Monto</th>
                  <th className="pb-2 pr-3">Pago</th>
                  <th className="pb-2 pr-3">Vencimiento</th>
                  <th className="pb-2 pr-3">Estado</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((sub) => (
                  <tr key={sub.id} className="border-b border-line-soft last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-ink">{sub.nombre}</td>
                    <td className="py-2.5 pr-3 font-mono text-ink">{sub.placa}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{ETIQUETA_TIPO[sub.tipoVehiculo] ?? sub.tipoVehiculo ?? '—'}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{ETIQUETA_PLAN[sub.tipoPlan] ?? sub.tipoPlan}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-ink-2">
                      {sub.montoPagado != null ? moneda(sub.montoPagado) : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-ink-2">{ETIQUETA_METODO[sub.metodoCobro] ?? sub.metodoCobro ?? '—'}</td>
                    <td className="py-2.5 pr-3 font-mono text-ink-2">{fechaCorta(sub.fechaVencimiento)}</td>
                    <td className="py-2.5 pr-3"><BadgeEstado sub={sub} /></td>
                    <td className="py-2.5 text-right">
                      <Button tamano={36} onClick={() => renovar(sub)}>Renovar</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p role="status" aria-live="polite" className="sr-only">{anuncio}</p>
    </section>
  );
}
