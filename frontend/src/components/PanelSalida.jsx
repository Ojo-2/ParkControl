import { useEffect, useRef, useState } from 'react';
import { Banknote, CheckCircle2, ChevronDown, Clock, CreditCard, FileText, RefreshCw, Search } from 'lucide-react';
import { consultarSalida, getTarifas, procesarPago } from '../services/api.js';
import { useRecurso } from '../hooks/useRecurso.js';
import { normalizarPlaca, validarPlaca } from '../lib/placa.js';
import { duracion, fechaHora, factor, moneda } from '../lib/formato.js';
import { cx } from '../lib/cx.js';
import { imprimirFactura } from '../lib/imprimirFactura.js';
import Button from './ui/Button.jsx';
import { CLASE_CONTROL, SelectField, TextField } from './ui/Campos.jsx';
import GrupoOpciones from './ui/GrupoOpciones.jsx';
import Aviso from './ui/Aviso.jsx';
import Comprobante from './ui/Comprobante.jsx';

// ---------------------------------------------------------------------------
// Catálogos fiscales SAT
// ---------------------------------------------------------------------------
const REGIMENES_FISCALES = [
  { valor: '601', etiqueta: '601 – General de Ley Personas Morales' },
  { valor: '603', etiqueta: '603 – Personas Morales sin fines lucrativos' },
  { valor: '605', etiqueta: '605 – Sueldos y Salarios e Ingresos Asimilados' },
  { valor: '612', etiqueta: '612 – Personas Físicas con Actividades Empresariales' },
  { valor: '616', etiqueta: '616 – Sin Obligaciones Fiscales' },
  { valor: '626', etiqueta: '626 – Régimen Simplificado de Confianza (RESICO)' },
];

const USOS_CFDI = [
  { valor: 'G01', etiqueta: 'G01 – Adquisición de mercancías' },
  { valor: 'G03', etiqueta: 'G03 – Gastos en general' },
  { valor: 'CP01', etiqueta: 'CP01 – Pagos' },
  { valor: 'P01', etiqueta: 'P01 – Por definir' },
];

// ---------------------------------------------------------------------------
// Formulario fiscal CFDI desplegable
// ---------------------------------------------------------------------------
function FormularioCFDI({ datos, onChange, errores }) {
  const selectCls =
    'mt-2 h-13 w-full rounded-control border border-field-line bg-surface px-3.5 text-[15px] text-ink focus:outline-none focus:ring-2 focus:ring-brand';

  return (
    <div className="mt-3 space-y-3 rounded-control border border-line-soft bg-canvas p-3">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
        <FileText size={14} className="text-brand" aria-hidden="true" />
        Datos fiscales del receptor
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          id="cfdi-rfc"
          etiqueta="RFC del receptor"
          mono
          value={datos.rfc}
          onChange={(e) => onChange('rfc', e.target.value.toUpperCase())}
          error={errores?.rfc}
          maxLength={13}
          placeholder="XAXX010101000"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <TextField
          id="cfdi-razon"
          etiqueta="Nombre / Razón Social"
          value={datos.razonSocial}
          onChange={(e) => onChange('razonSocial', e.target.value)}
          error={errores?.razonSocial}
          maxLength={80}
          placeholder="Público en General"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          id="cfdi-cp"
          etiqueta="Código Postal"
          value={datos.codigoPostal}
          onChange={(e) => onChange('codigoPostal', e.target.value)}
          error={errores?.codigoPostal}
          maxLength={5}
          placeholder="06600"
          inputMode="numeric"
        />

        <div>
          <label htmlFor="cfdi-regimen" className="block text-[13px] font-medium leading-[18px] text-ink-2">
            Régimen Fiscal
          </label>
          <select
            id="cfdi-regimen"
            value={datos.regimenFiscal}
            onChange={(e) => onChange('regimenFiscal', e.target.value)}
            className={selectCls}
          >
            <option value="">Selecciona…</option>
            {REGIMENES_FISCALES.map((r) => (
              <option key={r.valor} value={r.valor}>{r.etiqueta}</option>
            ))}
          </select>
          {errores?.regimenFiscal && (
            <p className="mt-1 text-[12px] text-busy-ink">{errores.regimenFiscal}</p>
          )}
        </div>

        <div>
          <label htmlFor="cfdi-uso" className="block text-[13px] font-medium leading-[18px] text-ink-2">
            Uso del CFDI
          </label>
          <select
            id="cfdi-uso"
            value={datos.usoCFDI}
            onChange={(e) => onChange('usoCFDI', e.target.value)}
            className={selectCls}
          >
            <option value="">Selecciona…</option>
            {USOS_CFDI.map((u) => (
              <option key={u.valor} value={u.valor}>{u.etiqueta}</option>
            ))}
          </select>
          {errores?.usoCFDI && (
            <p className="mt-1 text-[12px] text-busy-ink">{errores.usoCFDI}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const METODOS = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo', icono: Banknote },
  { valor: 'TARJETA',  etiqueta: 'Tarjeta',  icono: CreditCard },
];

const ETIQUETA_TIPO   = { AUTOMOVIL: 'Automóvil', SUV: 'SUV / Camioneta', MOTOCICLETA: 'Motocicleta' };
const ETIQUETA_METODO = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta' };
const ESTADO_FISCAL   = { FACTURADO_INDIVIDUAL: 'Facturado individual', PENDIENTE_GLOBAL: 'Pendiente global' };

function Dato({ etiqueta, valor, mono, Icono }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium leading-4 text-ink-3">{etiqueta}</span>
      <span className={cx('flex items-center gap-1.5 text-sm font-medium text-ink', mono && 'font-mono tabular-nums')}>
        {Icono && <Icono size={13} aria-hidden="true" className="shrink-0 text-ink-4" />}
        {valor}
      </span>
    </div>
  );
}

function Fila({ etiqueta, valor, grupo = false, fuerte = false }) {
  return (
    <div className={cx('flex h-9 items-center justify-between gap-4 border-b border-line-soft', grupo && 'border-t border-t-line')}>
      <dt className={cx('text-sm', fuerte ? 'font-semibold text-ink' : 'text-ink-3')}>{etiqueta}</dt>
      <dd className={cx('font-mono text-sm tabular-nums', fuerte ? 'font-semibold text-ink' : 'font-medium text-ink')}>
        {valor}
      </dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------
export default function PanelSalida({ pisos, onPagado, onListo }) {
  const [placa,        setPlaca]        = useState('');
  const [consulta,     setConsulta]     = useState(null);
  const [descuentoId,  setDescuentoId]  = useState('');
  const [metodo,       setMetodo]       = useState('EFECTIVO');
  const [factura,      setFactura]      = useState(false);
  const [datosCFDI,    setDatosCFDI]    = useState({
    rfc: 'XAXX010101000', razonSocial: 'Público en General',
    codigoPostal: '', regimenFiscal: '616', usoCFDI: 'G03',
  });
  const [erroresCFDI,  setErroresCFDI]  = useState({});
  const [buscando,     setBuscando]     = useState(false);
  const [cobrando,     setCobrando]     = useState(false);
  const [errorPlaca,   setErrorPlaca]   = useState('');
  const [errorBusqueda,setErrorBusqueda]= useState('');
  const [errorCobro,   setErrorCobro]   = useState('');
  const [comprobante,  setComprobante]  = useState(null);
  const [anuncio,      setAnuncio]      = useState('');
  const inputPlaca  = useRef(null);
  const refTitulo   = useRef(null);

  const { datos: tarifas, recargar: recargarTarifas } = useRecurso(() => getTarifas());
  const descuentos = (tarifas?.descuentos ?? []).filter((d) => d.activo !== false);

  useEffect(() => { onListo?.(recargarTarifas); }, [onListo, recargarTarifas]);
  useEffect(() => { if (comprobante) refTitulo.current?.focus(); }, [comprobante]);

  const estancia        = consulta?.estancia  ?? null;
  const cotizacion      = consulta?.cotizacion ?? null;
  const descuentoAplicado = consulta?.descuento ?? null;
  const esAbonado       = consulta?.esAbonado  ?? false;
  const suscripcionInfo = consulta?.suscripcion ?? null;
  const pisoNombre = estancia ? pisos.find((p) => p.id === estancia.pisoId)?.nombre : '';

  function alCambiarPlaca(e) {
    setPlaca(normalizarPlaca(e.target.value));
    if (errorPlaca)    setErrorPlaca('');
    if (errorBusqueda) setErrorBusqueda('');
    if (consulta)      { setConsulta(null); setAnuncio(''); }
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
    if (!datosCFDI.regimenFiscal)
      e.regimenFiscal = 'Selecciona el régimen fiscal.';
    if (!datosCFDI.usoCFDI)
      e.usoCFDI = 'Selecciona el uso del CFDI.';
    return e;
  }

  async function cotizar(placaAConsultar, descuento) {
    setBuscando(true);
    setErrorBusqueda(''); setErrorCobro(''); setAnuncio('');
    try {
      const datos = await consultarSalida(placaAConsultar, descuento || undefined);
      setConsulta(datos);
      setAnuncio(`Cotización de ${datos.estancia.placa}: ${moneda(datos.cotizacion.montoTotal)} MXN${datos.descuento ? ` con ${datos.descuento.nombre}` : ''}.`);
    } catch (err) {
      setConsulta(null); setErrorBusqueda(err.message);
    } finally { setBuscando(false); }
  }

  async function buscar(e) {
    e.preventDefault();
    const err = validarPlaca(placa);
    if (err) { setErrorPlaca(err); inputPlaca.current?.focus(); return; }
    setErrorPlaca('');
    await cotizar(normalizarPlaca(placa), descuentoId);
  }

  function alCambiarPromocion(e) {
    const sig = e.target.value;
    setDescuentoId(sig);
    if (consulta) cotizar(consulta.estancia.placa, sig);
  }

  async function cobrar() {
    if (!consulta) return;

    // Validar CFDI si se requiere
    if (factura) {
      const errsCFDI = validarCFDI();
      if (Object.keys(errsCFDI).length) { setErroresCFDI(errsCFDI); return; }
    }

    setCobrando(true); setErrorCobro('');
    try {
      const pago = await procesarPago({
        estanciaId:     consulta.estancia.id,
        metodoPago:     metodo,
        requiereFactura: factura,
        datosFiscales:  factura ? datosCFDI : undefined,
        descuentoId:    descuentoId || undefined,
      });
      setComprobante(pago);
      setAnuncio(`Pago registrado. Total: ${moneda(pago.cobro.montoTotal)} MXN. Folio ${pago.id}.`);
      onPagado?.();

      // Generar PDF de factura si se solicitó
      if (factura) {
        imprimirFactura({ pago, datosFiscales: datosCFDI });
      }
    } catch (err) {
      setErrorCobro(err.message);
    } finally { setCobrando(false); }
  }

  function nuevaConsulta() {
    setComprobante(null); setConsulta(null); setPlaca(''); setFactura(false);
    setDescuentoId(''); setMetodo('EFECTIVO'); setErrorBusqueda(''); setErrorCobro('');
    setAnuncio(''); setErroresCFDI({});
    requestAnimationFrame(() => inputPlaca.current?.focus());
  }

  // ── Pantalla de comprobante ───────────────────────────────────────────
  if (comprobante) {
    return (
      <Comprobante
        titulo="Pago registrado"
        descripcion={`Estancia cerrada y cajón ${comprobante.codigoCajon} liberado.`}
        refTitulo={refTitulo}
        filas={[
          { etiqueta: 'Placa',       valor: comprobante.placa, mono: true },
          { etiqueta: 'Cajón',       valor: comprobante.codigoCajon, mono: true },
          { etiqueta: 'Tiempo total', valor: duracion(comprobante.tiempoTotalMinutos) },
          { etiqueta: 'Método de pago', valor: ETIQUETA_METODO[comprobante.detallesPago?.metodoPago] ?? comprobante.detallesPago?.metodoPago },
          ...(comprobante.cobro.descuento
            ? [{ etiqueta: `Descuento ${comprobante.cobro.descuento.nombre} (−${comprobante.cobro.descuento.porcentaje}%)`,
                 valor: `−${moneda(comprobante.cobro.descuento.monto)}`, mono: true }]
            : []),
          { etiqueta: 'Subtotal',     valor: moneda(comprobante.cobro.subtotal),   mono: true },
          { etiqueta: 'IVA 16%',      valor: moneda(comprobante.cobro.iva),        mono: true },
          { etiqueta: 'Total cobrado', valor: `${moneda(comprobante.cobro.montoTotal)} ${comprobante.cobro.moneda ?? 'MXN'}`, mono: true, destacado: true },
          { etiqueta: 'Folio',        valor: comprobante.id, mono: true },
          { etiqueta: 'Token de autofactura', valor: comprobante.facturacion?.tokenAutofacturacion ?? '—', mono: true, ancho: true },
          { etiqueta: 'Estado fiscal', valor: ESTADO_FISCAL[comprobante.facturacion?.estadoFacturacion] ?? comprobante.facturacion?.estadoFacturacion ?? '—', ancho: true },
        ]}
        acciones={
          <Button variante="secondary" tamano={44} onClick={nuevaConsulta}>
            Nueva consulta
          </Button>
        }
      />
    );
  }

  // ── Panel principal ───────────────────────────────────────────────────
  return (
    <div className="rounded-card border border-line bg-surface">
      <div className="grid gap-5 p-4 sm:p-5 lg:min-h-[448px] lg:grid-cols-[minmax(0,1fr)_minmax(320px,466px)] lg:gap-6">

        {/* ─ Columna izquierda: Cotización ─────────────────────────── */}
        <div className="flex min-w-0 flex-col">
          <form onSubmit={buscar} noValidate>
            <label htmlFor="placa-salida" className="block text-[13px] font-medium leading-[18px] text-ink-2">
              Placa del vehículo
            </label>
            <div className="mt-2 flex gap-3">
              <input
                id="placa-salida"
                ref={inputPlaca}
                value={placa}
                onChange={alCambiarPlaca}
                onBlur={() => setErrorPlaca(placa ? validarPlaca(placa) : '')}
                maxLength={10}
                placeholder="Ej. XYZ789"
                autoComplete="off"
                spellCheck={false}
                inputMode="text"
                autoCapitalize="characters"
                aria-invalid={errorPlaca ? true : undefined}
                aria-describedby={errorPlaca ? 'placa-salida-error' : undefined}
                className={cx(
                  CLASE_CONTROL,
                  'h-13 min-w-0 flex-1 px-3.5 font-mono text-base font-semibold tracking-[0.02em] tabular-nums',
                  errorPlaca && 'border-busy-ink',
                )}
              />
              <Button type="submit" tamano={52} disabled={buscando} className="shrink-0">
                {buscando ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
                {buscando ? 'Buscando…' : 'Buscar'}
              </Button>
            </div>
            {errorPlaca && <p id="placa-salida-error" className="mt-1.5 text-[13px] font-medium text-busy-ink">{errorPlaca}</p>}
            {errorBusqueda && <Aviso id="salida-error" className="mt-3">{errorBusqueda}</Aviso>}
          </form>

          {consulta ? (
            <>
              <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-[28px] font-semibold leading-tight tracking-[0.01em] tabular-nums text-ink">{estancia.placa}</p>
                  <p className="mt-1 text-[13px] text-ink-3">{estancia.codigoCajon}{pisoNombre ? ` · ${pisoNombre}` : ''}</p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-medium text-ink-3">Total a cobrar</p>
                  <p className="mt-1.5 font-mono text-[32px] font-semibold leading-none tracking-[-0.01em] tabular-nums text-ink">
                    {moneda(cotizacion.montoTotal)}
                    <span className="ml-2 text-[19px] font-semibold tracking-[0.02em] text-ink-3">MXN</span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
                <Dato etiqueta="Vehículo" valor={ETIQUETA_TIPO[estancia.tipoVehiculo] ?? estancia.tipoVehiculo} />
                <Dato etiqueta="Entrada"  valor={fechaHora(estancia.fechaEntrada)} mono />
                <Dato etiqueta="Tiempo transcurrido" valor={duracion(cotizacion.minutosTotales)} mono Icono={Clock} />
              </div>

              {esAbonado && suscripcionInfo && (
                <div className="mt-4 flex items-center gap-3 rounded-control border border-emerald-200 bg-emerald-50 px-3 py-2">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">Abonado / Suscripción Vigente</span>
                  <span className="text-xs text-emerald-600">{suscripcionInfo.nombre} · Plan {suscripcionInfo.tipoPlan} · Vence {suscripcionInfo.fechaVencimiento?.slice(0, 10)}</span>
                </div>
              )}

              <div className="mt-6 lg:mt-auto lg:pt-6">
                <dl className="border-t border-line-soft">
                  {cotizacion.horasDiurnas > 0 && <Fila etiqueta={`Primera hora (factor ${factor(cotizacion.factorVehiculo)}×)`} valor={`${cotizacion.horasDiurnas} h`} />}
                  {cotizacion.fraccionesDiurnas > 0 && <Fila etiqueta={`Fracciones de 15 min (×${cotizacion.fraccionesDiurnas})`} valor={`${cotizacion.fraccionesDiurnas * 15} min`} />}
                  {cotizacion.horasNocturnas > 0 && <Fila etiqueta="Tarifa nocturna fija" valor="Aplicada" />}
                  {cotizacion.descuentoMonto > 0 && <Fila etiqueta={`Descuento ${descuentoAplicado?.nombre ?? ''} (−${cotizacion.descuentoPorcentaje}%)`.trim()} valor={`−${moneda(cotizacion.descuentoMonto)}`} />}
                  <Fila grupo etiqueta="Subtotal" valor={moneda(cotizacion.subtotal)} />
                  <Fila etiqueta="IVA 16%"        valor={moneda(cotizacion.iva)} />
                  <Fila grupo fuerte etiqueta="Total" valor={`${moneda(cotizacion.montoTotal)} MXN`} />
                </dl>
              </div>
            </>
          ) : (
            <div className="mt-5 rounded-control border border-line-soft bg-canvas px-4 py-6 text-center">
              <p className="text-sm font-medium text-ink-2">Sin consulta</p>
              <p className="mx-auto mt-1 max-w-[36ch] text-[13px] leading-5 text-ink-3">Busca la placa de un vehículo con estancia activa para cotizar la salida.</p>
            </div>
          )}
        </div>

        {/* ─ Columna derecha: Cobro ─────────────────────────────────── */}
        <div className="flex flex-col border-t border-line-soft pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <GrupoOpciones
            id="metodo-pago"
            etiqueta="Método de pago"
            valor={metodo}
            onCambiar={setMetodo}
            opciones={METODOS}
            forma="fila"
            deshabilitado={!cotizacion || cobrando}
          />

          <SelectField
            id="promocion-salida"
            etiqueta="Promoción"
            className="mt-4"
            value={descuentoId}
            onChange={alCambiarPromocion}
            disabled={!cotizacion || cobrando || descuentos.length === 0}
            hint={descuentos.length === 0 ? 'No hay promociones activas.' : 'Ajusta el total cotizado y el importe que se cobra.'}
          >
            <option value="">Sin descuento</option>
            {descuentos.map((d) => <option key={d.id} value={d.id}>{d.nombre} (−{d.porcentaje}%)</option>)}
          </SelectField>

          {/* ── Checkbox CFDI ── */}
          <label
            htmlFor="cfdi"
            className={cx('mt-5 flex min-h-11 items-center gap-3', cotizacion && !cobrando ? 'cursor-pointer' : 'cursor-not-allowed')}
          >
            <input
              id="cfdi"
              type="checkbox"
              checked={factura}
              onChange={(e) => { setFactura(e.target.checked); if (!e.target.checked) setErroresCFDI({}); }}
              disabled={!cotizacion || cobrando}
              className="h-6 w-6 shrink-0 rounded-xs border border-field-line accent-brand disabled:border-line"
            />
            <span className="flex items-center gap-1.5 text-sm text-ink-2">
              <FileText size={14} className="shrink-0 text-ink-4" aria-hidden="true" />
              ¿Requiere Factura Fiscal (CFDI)?
              <ChevronDown size={13} className={cx('transition-transform text-ink-4', factura && 'rotate-180')} aria-hidden="true" />
            </span>
          </label>

          {/* ── Formulario CFDI desplegable ── */}
          {factura && (
            <FormularioCFDI
              datos={datosCFDI}
              onChange={alCambioCFDI}
              errores={erroresCFDI}
            />
          )}

          {/* ── Botón de cobro ── */}
          <div className="mt-auto pt-6">
            {errorCobro && <Aviso id="cobro-error" className="mb-3">{errorCobro}</Aviso>}

            <div className="mb-3.5 flex items-baseline justify-between gap-4 border-t border-line-soft pt-4">
              <span className="text-[13px] font-medium text-ink-3">Total a cobrar</span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {cotizacion ? (
                  <>{moneda(cotizacion.montoTotal)}<span className="ml-1.5 text-sm font-semibold text-ink-3">MXN</span></>
                ) : <span className="text-ink-3">—</span>}
              </span>
            </div>

            <Button
              variante="primary"
              tamano={52}
              className="w-full"
              onClick={cobrar}
              disabled={!cotizacion || cobrando}
              aria-busy={cobrando}
            >
              {cobrando ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
              {cobrando ? 'Procesando…' : 'Confirmar pago y liberar cajón'}
            </Button>

            {factura && cotizacion && (
              <p className="mt-2 text-center text-xs text-ink-3">
                <FileText size={11} className="inline mr-1" />
                Se generará el PDF de factura CFDI al confirmar.
              </p>
            )}

            {!cotizacion && <p className="mt-2 text-xs leading-4 text-ink-3">Busca una placa para habilitar el cobro.</p>}
          </div>
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">{anuncio}</p>
    </div>
  );
}
