import { useMemo, useState } from 'react';
import { ChevronDown, FileText, Plus, RefreshCw, UserCheck } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { TextField } from '../components/ui/Campos.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { getSuscripciones, crearSuscripcion, getTarifas } from '../services/api.js';
import { ETIQUETA_PLAN, TIPO_PLAN } from '../lib/dominio.js';
import { fechaCorta, moneda } from '../lib/formato.js';
import { imprimirFacturaSuscripcion } from '../lib/imprimirFactura.js';

// ---------------------------------------------------------------------------
// Helpers de fecha
// ---------------------------------------------------------------------------

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function primerDiaMesActual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function ultimoDiaMesSiguiente() {
  const d = new Date();
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 2, 0);
  return `${ultimo.getFullYear()}-${String(ultimo.getMonth() + 1).padStart(2, '0')}-${String(ultimo.getDate()).padStart(2, '0')}`;
}

function sumarMeses(isoFecha, meses) {
  const d = new Date(isoFecha + 'T12:00:00');
  d.setMonth(d.getMonth() + meses);
  return d.toISOString().slice(0, 10);
}

function calcularVencimiento(fechaInicio, tipoPlan, cantidad) {
  if (!fechaInicio) return '';
  const n = Number(cantidad) || 1;
  if (tipoPlan === TIPO_PLAN.MENSUAL)    return sumarMeses(fechaInicio, n);
  if (tipoPlan === TIPO_PLAN.TRIMESTRAL) return sumarMeses(fechaInicio, n * 3);
  if (tipoPlan === TIPO_PLAN.ANUAL)      return sumarMeses(fechaInicio, 12);
  return '';
}

function opcionesCantidad(tipoPlan) {
  if (tipoPlan === TIPO_PLAN.MENSUAL)    return Array.from({ length: 11 }, (_, i) => i + 1);
  if (tipoPlan === TIPO_PLAN.TRIMESTRAL) return [1, 2, 3];
  return [];
}

/**
 * Calcula el monto total a pagar según el plan configurado en Tarifas.
 * precio × cantidad (para Mensual y Trimestral) ó precio directo (Anual).
 */
function calcularMontoPlan(tarifas, tipoPlan, cantidad) {
  if (!tarifas) return null;
  if (tipoPlan === TIPO_PLAN.MENSUAL)
    return (tarifas.precioSuscripcionMensual    ?? 0) * cantidad;
  if (tipoPlan === TIPO_PLAN.TRIMESTRAL)
    return (tarifas.precioSuscripcionTrimestral ?? 0) * cantidad;
  if (tipoPlan === TIPO_PLAN.ANUAL)
    return  tarifas.precioSuscripcionAnual      ?? 0;
  return null;
}

// ---------------------------------------------------------------------------
// Badge de estado
// ---------------------------------------------------------------------------
function BadgeEstado({ sub }) {
  const hoy   = new Date();
  const vence = new Date(sub.fechaVencimiento);
  if (!sub.activa)
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">Inactiva</span>;
  if (vence < hoy)
    return <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Vencida</span>;
  const dias = Math.ceil((vence - hoy) / 86400000);
  if (dias <= 7)
    return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Vence en {dias}d</span>;
  return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">Vigente</span>;
}

// ---------------------------------------------------------------------------
// Catálogos fiscales SAT
// ---------------------------------------------------------------------------
const REGIMENES_FISCALES = [
  { valor: '601',  etiqueta: '601 – General de Ley Personas Morales' },
  { valor: '603',  etiqueta: '603 – Personas Morales sin fines lucrativos' },
  { valor: '605',  etiqueta: '605 – Sueldos y Salarios e Ingresos Asimilados' },
  { valor: '612',  etiqueta: '612 – Personas Físicas con Actividades Empresariales' },
  { valor: '616',  etiqueta: '616 – Sin Obligaciones Fiscales' },
  { valor: '626',  etiqueta: '626 – Régimen Simplificado de Confianza (RESICO)' },
];

const USOS_CFDI = [
  { valor: 'G01',  etiqueta: 'G01 – Adquisición de mercancías' },
  { valor: 'G03',  etiqueta: 'G03 – Gastos en general' },
  { valor: 'CP01', etiqueta: 'CP01 – Pagos' },
  { valor: 'P01',  etiqueta: 'P01 – Por definir' },
];

// Formulario fiscal CFDI reutilizable
function FormularioCFDI({ datos, onChange, errores, selectCls }) {
  return (
    <div className="rounded-control border border-blue-200 bg-blue-50/50 p-3 space-y-3">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-brand">
        <FileText size={14} aria-hidden="true" />
        Datos fiscales del receptor (CFDI)
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="cfdi-sub-rfc" etiqueta="RFC del receptor" mono
          value={datos.rfc}
          onChange={(e) => onChange('rfc', e.target.value.toUpperCase())}
          error={errores?.rfc} maxLength={13} placeholder="XAXX010101000"
          autoCapitalize="characters" autoComplete="off" />
        <TextField id="cfdi-sub-razon" etiqueta="Nombre / Razón Social"
          value={datos.razonSocial}
          onChange={(e) => onChange('razonSocial', e.target.value)}
          error={errores?.razonSocial} maxLength={80} placeholder="Público en General" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField id="cfdi-sub-cp" etiqueta="Código Postal"
          value={datos.codigoPostal}
          onChange={(e) => onChange('codigoPostal', e.target.value)}
          error={errores?.codigoPostal} maxLength={5} placeholder="06600" inputMode="numeric" />
        <div>
          <label htmlFor="cfdi-sub-regimen" className="block text-[13px] font-medium leading-[18px] text-ink-2">Régimen Fiscal</label>
          <select id="cfdi-sub-regimen" value={datos.regimenFiscal}
            onChange={(e) => onChange('regimenFiscal', e.target.value)} className={selectCls}>
            <option value="">Selecciona…</option>
            {REGIMENES_FISCALES.map((r) => <option key={r.valor} value={r.valor}>{r.etiqueta}</option>)}
          </select>
          {errores?.regimenFiscal && <p className="mt-1 text-[12px] text-busy-ink">{errores.regimenFiscal}</p>}
        </div>
        <div>
          <label htmlFor="cfdi-sub-uso" className="block text-[13px] font-medium leading-[18px] text-ink-2">Uso del CFDI</label>
          <select id="cfdi-sub-uso" value={datos.usoCFDI}
            onChange={(e) => onChange('usoCFDI', e.target.value)} className={selectCls}>
            <option value="">Selecciona…</option>
            {USOS_CFDI.map((u) => <option key={u.valor} value={u.valor}>{u.etiqueta}</option>)}
          </select>
          {errores?.usoCFDI && <p className="mt-1 text-[12px] text-busy-ink">{errores.usoCFDI}</p>}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formulario de alta — recibe `tarifas` del padre
// ---------------------------------------------------------------------------
const METODOS_COBRO  = ['EFECTIVO', 'TARJETA'];
const TIPOS_VEHICULO = ['AUTOMOVIL', 'SUV', 'MOTOCICLETA'];
const ETIQUETA_TIPO  = { AUTOMOVIL: 'Automóvil', SUV: 'SUV / Camioneta', MOTOCICLETA: 'Motocicleta' };
const ETIQUETA_METODO_LOCAL = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta' };

function FormularioAlta({ tarifas, onCreada, onCancelar }) {
  const hoy = hoyISO();

  const [nombre,      setNombre]      = useState('');
  const [telefono,    setTelefono]    = useState('');
  const [placa,       setPlaca]       = useState('');
  const [tipoVehiculo,setTipoVehiculo]= useState('AUTOMOVIL');
  const [metodoCobro, setMetodoCobro] = useState('EFECTIVO');
  const [tipoPlan,    setTipoPlan]    = useState(TIPO_PLAN.MENSUAL);
  const [cantidad,    setCantidad]    = useState(1);
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [errores,     setErrores]     = useState({});
  const [errorG,      setErrorG]      = useState('');
  const [enviando,    setEnviando]    = useState(false);

  // ── Estado del formulario CFDI ──
  const [requiereFactura, setRequiereFactura] = useState(false);
  const [datosCFDI, setDatosCFDI] = useState({
    rfc: 'XAXX010101000', razonSocial: 'Público en General',
    codigoPostal: '', regimenFiscal: '616', usoCFDI: 'G03',
  });
  const [erroresCFDI, setErroresCFDI] = useState({});

  const opciones         = opcionesCantidad(tipoPlan);
  const esAnual          = tipoPlan === TIPO_PLAN.ANUAL;
  const fechaVencimiento = useMemo(
    () => calcularVencimiento(fechaInicio, tipoPlan, esAnual ? 1 : cantidad),
    [fechaInicio, tipoPlan, cantidad, esAnual],
  );

  // Monto derivado automáticamente de las tarifas configuradas en Administración
  const montoPlan = useMemo(
    () => calcularMontoPlan(tarifas, tipoPlan, esAnual ? 1 : cantidad),
    [tarifas, tipoPlan, cantidad, esAnual],
  );

  function limpiarError(campo) {
    if (errores[campo]) setErrores((p) => { const n = { ...p }; delete n[campo]; return n; });
    if (errorG) setErrorG('');
  }

  function alCambiarPlan(nuevo) {
    setTipoPlan(nuevo);
    setCantidad(1);
    limpiarError('tipoPlan');
  }

  function alCambioCFDI(campo, valor) {
    setDatosCFDI((prev) => ({ ...prev, [campo]: valor }));
    if (erroresCFDI[campo]) setErroresCFDI((p) => { const n = { ...p }; delete n[campo]; return n; });
  }

  function validarCFDI() {
    const e = {};
    if (!/^[A-Z&Ñ]{3,4}[0-9]{6}[A-Z0-9]{3}$/.test(datosCFDI.rfc))
      e.rfc = 'RFC inválido. Ej. XAXX010101000';
    if (!datosCFDI.razonSocial?.trim())
      e.razonSocial = 'El nombre o razón social es requerido.';
    if (!/^\d{5}$/.test(datosCFDI.codigoPostal))
      e.codigoPostal = 'Código postal de 5 dígitos.';
    if (!datosCFDI.regimenFiscal) e.regimenFiscal = 'Selecciona el régimen fiscal.';
    if (!datosCFDI.usoCFDI)       e.usoCFDI       = 'Selecciona el uso del CFDI.';
    return e;
  }

  function validar() {
    const e = {};
    if (!nombre.trim())   e.nombre   = 'El nombre es requerido.';
    if (!telefono.trim()) e.telefono = 'El teléfono es requerido.';
    if (!placa.trim())    e.placa    = 'La placa es requerida.';
    if (!fechaInicio)
      e.fechaInicio = 'La fecha de inicio es requerida.';
    else if (fechaInicio < primerDiaMesActual())
      e.fechaInicio = 'La fecha de inicio no puede ser anterior al mes en curso.';
    else if (fechaInicio > ultimoDiaMesSiguiente())
      e.fechaInicio = 'La fecha de inicio no puede ser posterior al mes siguiente.';
    return e;
  }

  async function guardar(e) {
    e.preventDefault();
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    // Validar CFDI si se requiere
    if (requiereFactura) {
      const errsCFDI = validarCFDI();
      if (Object.keys(errsCFDI).length) { setErroresCFDI(errsCFDI); return; }
    }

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
        fechaInicio:      fechaInicio + 'T12:00:00',
        fechaVencimiento: fechaVencimiento + 'T23:59:59',
        montoPagado:      montoPlan ?? 0,
        metodoCobro,
      });

      // Generar factura si se solicitó
      if (requiereFactura) {
        imprimirFacturaSuscripcion({ suscripcion: nueva, datosFiscales: datosCFDI });
      }

      onCreada(nueva);
    } catch (err) { setErrorG(err.message); }
    finally { setEnviando(false); }
  }

  const selectCls = 'mt-2 h-13 w-full rounded-control border border-field-line bg-surface px-3.5 text-[15px] text-ink focus:outline-none focus:ring-2 focus:ring-brand';

  // Precio unitario del plan según tarifas
  const precioUnitario =
    tipoPlan === TIPO_PLAN.MENSUAL    ? tarifas?.precioSuscripcionMensual
    : tipoPlan === TIPO_PLAN.TRIMESTRAL ? tarifas?.precioSuscripcionTrimestral
    : tarifas?.precioSuscripcionAnual;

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

      {/* Fila 3: plan, cantidad y fecha de inicio */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="sub-plan" className="block text-[13px] font-medium leading-[18px] text-ink-2">Tipo de plan</label>
          <select id="sub-plan" value={tipoPlan} onChange={(e) => alCambiarPlan(e.target.value)} className={selectCls}>
            {Object.values(TIPO_PLAN).map((p) => <option key={p} value={p}>{ETIQUETA_PLAN[p]}</option>)}
          </select>
        </div>

        {!esAnual ? (
          <div>
            <label htmlFor="sub-cantidad" className="block text-[13px] font-medium leading-[18px] text-ink-2">
              {tipoPlan === TIPO_PLAN.MENSUAL ? 'Número de meses' : 'Trimestres'}
            </label>
            <select id="sub-cantidad" value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} className={selectCls}>
              {opciones.map((n) => (
                <option key={n} value={n}>
                  {n} {tipoPlan === TIPO_PLAN.MENSUAL ? (n === 1 ? 'mes' : 'meses') : (n === 1 ? 'trimestre' : 'trimestres')}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-end pb-1">
            <p className="text-[13px] text-ink-3">Duración fija: <strong className="text-ink">1 año</strong></p>
          </div>
        )}

        <TextField id="sub-inicio" etiqueta="Fecha de inicio" type="date"
          value={fechaInicio}
          min={primerDiaMesActual()}
          max={ultimoDiaMesSiguiente()}
          onChange={(e) => { setFechaInicio(e.target.value); limpiarError('fechaInicio'); }}
          error={errores.fechaInicio}
          hint={`${primerDiaMesActual()} – ${ultimoDiaMesSiguiente()}`} />
      </div>

      {/* Fila 4: método de cobro */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="sub-metodo" className="block text-[13px] font-medium leading-[18px] text-ink-2">Método de cobro</label>
          <select id="sub-metodo" value={metodoCobro} onChange={(e) => setMetodoCobro(e.target.value)} className={selectCls}>
            {METODOS_COBRO.map((m) => <option key={m} value={m}>{ETIQUETA_METODO_LOCAL[m]}</option>)}
          </select>
        </div>

        {/* Monto: solo lectura, calculado desde tarifas de administración */}
        <div>
          <p className="block text-[13px] font-medium leading-[18px] text-ink-2">Monto a cobrar</p>
          <div className="mt-2 flex h-13 items-center rounded-control border border-line-soft bg-canvas px-3.5">
            {montoPlan != null ? (
              <span className="font-mono text-base font-semibold tabular-nums text-ink">
                {moneda(montoPlan)}
              </span>
            ) : (
              <span className="text-sm text-ink-3">Configure precios en Tarifas</span>
            )}
          </div>
          {precioUnitario != null && !esAnual && (
            <p className="mt-1 text-xs text-ink-3">
              {moneda(precioUnitario)} × {cantidad} {tipoPlan === TIPO_PLAN.MENSUAL ? (cantidad === 1 ? 'mes' : 'meses') : (cantidad === 1 ? 'trimestre' : 'trimestres')}
            </p>
          )}
        </div>
      </div>

      {/* Vencimiento calculado */}
      {fechaVencimiento && (
        <div className="rounded-control border border-emerald-200 bg-emerald-50 px-4 py-3">
          <span className="text-[13px] font-medium text-emerald-700">
            Vencimiento:&nbsp;
            <strong className="font-mono">{fechaVencimiento}</strong>
            {' · '}
            {esAnual ? '1 año' : tipoPlan === TIPO_PLAN.MENSUAL
              ? `${cantidad} mes${cantidad > 1 ? 'es' : ''}`
              : `${cantidad} trimestre${cantidad > 1 ? 's' : ''}`}
            {montoPlan != null && (
              <> · <span className="font-semibold">{moneda(montoPlan)} MXN</span></>
            )}
          </span>
        </div>
      )}

      {/* Aviso si no hay precios configurados */}
      {precioUnitario == null && (
        <Aviso>
          No hay precio configurado para el plan {ETIQUETA_PLAN[tipoPlan]}.
          Configura los precios en <strong>Tarifas y promociones → Precios de suscripciones</strong>.
        </Aviso>
      )}

      {/* ── Factura CFDI ── */}
      <div className="border-t border-line-soft pt-4">
        <label
          htmlFor="sub-cfdi"
          className="flex cursor-pointer items-center gap-3"
        >
          <input
            id="sub-cfdi"
            type="checkbox"
            checked={requiereFactura}
            onChange={(e) => {
              setRequiereFactura(e.target.checked);
              if (!e.target.checked) setErroresCFDI({});
            }}
            disabled={enviando}
            className="h-5 w-5 shrink-0 rounded-xs border border-field-line accent-brand"
          />
          <span className="flex items-center gap-1.5 text-sm text-ink-2">
            <FileText size={14} className="shrink-0 text-ink-4" aria-hidden="true" />
            ¿Requiere Factura Fiscal (CFDI)?
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={`transition-transform text-ink-4 ${requiereFactura ? 'rotate-180' : ''}`}
            />
          </span>
        </label>

        {requiereFactura && (
          <div className="mt-3">
            <FormularioCFDI
              datos={datosCFDI}
              onChange={alCambioCFDI}
              errores={erroresCFDI}
              selectCls={selectCls}
            />
            <p className="mt-2 text-xs text-ink-3 flex items-center gap-1">
              <FileText size={11} aria-hidden="true" />
              Se generará el PDF de factura CFDI al crear la suscripción.
            </p>
          </div>
        )}
      </div>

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
  const { datos,     cargando,  error,  recargar }         = useRecurso(() => getSuscripciones());
  const { datos: tarifas }                                  = useRecurso(() => getTarifas());
  const [creando, setCreando]  = useState(false);
  const [anuncio, setAnuncio]  = useState('');

  const lista = datos ?? [];

  function alCrear(nueva) {
    setCreando(false);
    setAnuncio(`Suscripción de ${nueva.nombre} creada.`);
    recargar();
  }

  const ETIQUETA_METODO_L = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta' };
  const ETIQUETA_TIPO_L   = { AUTOMOVIL: 'Auto', SUV: 'SUV', MOTOCICLETA: 'Moto' };

  return (
    <section aria-labelledby="subs-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="subs-titulo" className="text-lg font-semibold tracking-[-0.01em] text-ink">
            Clientes frecuentes
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            Suscripciones y abonados · Precios configurados en{' '}
            <span className="font-medium text-ink-2">Tarifas → Precios de suscripciones</span>
          </p>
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
        {creando && (
          <FormularioAlta
            tarifas={tarifas}
            onCreada={alCrear}
            onCancelar={() => setCreando(false)}
          />
        )}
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
                </tr>
              </thead>
              <tbody>
                {lista.map((sub) => (
                  <tr key={sub.id} className="border-b border-line-soft last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-ink">{sub.nombre}</td>
                    <td className="py-2.5 pr-3 font-mono text-ink">{sub.placa}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{ETIQUETA_TIPO_L[sub.tipoVehiculo] ?? sub.tipoVehiculo ?? '—'}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{ETIQUETA_PLAN[sub.tipoPlan] ?? sub.tipoPlan}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-ink-2">
                      {sub.montoPagado != null ? moneda(sub.montoPagado) : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-ink-2">{ETIQUETA_METODO_L[sub.metodoCobro] ?? sub.metodoCobro ?? '—'}</td>
                    <td className="py-2.5 pr-3 font-mono text-ink-2">{fechaCorta(sub.fechaVencimiento)}</td>
                    <td className="py-2.5 pr-3"><BadgeEstado sub={sub} /></td>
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
