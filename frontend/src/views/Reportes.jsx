import { useEffect, useRef, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import PanelMetricas from '../components/ui/PanelMetricas.jsx';
import TablaDatos from '../components/ui/TablaDatos.jsx';
import { TextField } from '../components/ui/Campos.jsx';
import Button from '../components/ui/Button.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { useRecurso } from '../hooks/useRecurso.js';
import { getReporteDia } from '../services/api.js';
import { exportarCSV, exportarPDF } from '../lib/exportar.js';
import {
  conteo, diaDesdeISO, fechaCorta, fechaISODia, fechaLarga, horaCorta, moneda, numero, porcentaje,
} from '../lib/formato.js';
import { ETIQUETA_METODO, ETIQUETA_PLAN } from '../lib/dominio.js';

/** Entrada con fecha sólo cuando la estancia viene de otro día. */
function entradaDe(fila, dia) {
  const fecha = new Date(fila.fechaEntrada);
  const esDelDia = fechaISODia(fecha) === dia;
  return esDelDia ? horaCorta(fecha) : `${fechaCorta(fecha)} ${horaCorta(fecha)}`;
}

const COLUMNAS = (dia) => [
  { clave: 'placa', encabezado: 'Placa', mono: true },
  { clave: 'codigoCajon', encabezado: 'Cajón', mono: true },
  {
    clave: 'fechaEntrada',
    encabezado: 'Entrada',
    render: (fila) => <span className="whitespace-nowrap">{entradaDe(fila, dia)}</span>,
  },
  {
    clave: 'fechaSalida',
    encabezado: 'Salida',
    render: (fila) => (
      <span className="whitespace-nowrap">
        {fila.fechaSalida ? horaCorta(fila.fechaSalida) : '—'}
      </span>
    ),
  },
  {
    clave: 'minutos',
    encabezado: 'Duración',
    mono: true,
    render: (fila) =>
      fila.minutos === null ? '—' : `${numero(fila.minutos)} min`,
  },
  {
    clave: 'monto',
    encabezado: 'Total',
    mono: true,
    numerico: true,
    render: (fila) => (fila.monto === null ? '—' : moneda(fila.monto)),
  },
  {
    clave: 'metodoPago',
    encabezado: 'Método',
    render: (fila) => ETIQUETA_METODO[fila.metodoPago] ?? '—',
  },
  {
    clave: 'estado',
    encabezado: 'Estado',
    render: (fila) => (fila.estado === 'ACTIVA' ? 'En curso' : 'Cobrada'),
  },
];

const COLUMNAS_SUBS = [
  { clave: 'nombre', encabezado: 'Titular' },
  { clave: 'placa', encabezado: 'Placa', mono: true },
  { clave: 'tipoPlan', encabezado: 'Plan', render: (f) => ETIQUETA_PLAN[f.tipoPlan] ?? f.tipoPlan ?? '—' },
  {
    clave: 'montoPagado',
    encabezado: 'Monto',
    mono: true,
    numerico: true,
    render: (f) => (f.montoPagado != null ? moneda(f.montoPagado) : '—'),
  },
  {
    clave: 'metodoCobro',
    encabezado: 'Método',
    render: (f) => ETIQUETA_METODO[f.metodoCobro] ?? '—',
  },
  {
    clave: 'creadoEn',
    encabezado: 'Cobrada',
    render: (f) => (f.creadoEn ? horaCorta(new Date(f.creadoEn)) : '—'),
  },
];

/**
 * Reporte del día: importes cobrados, ocupación promedio e historial de
 * estancias. El selector de día manda sobre las tres regiones, así que lo que
 * se lee siempre pertenece a la misma fecha.
 */
export default function Reportes() {
  const [fecha, setFecha] = useState(() => fechaISODia());
  const [anuncio, setAnuncio] = useState('');
  const refTitulo = useRef(null);

  const { datos, cargando, error, recargar } = useRecurso(() => getReporteDia(fecha));

  useEffect(() => {
    refTitulo.current?.focus();
  }, []);

  const ingresos = datos?.ingresos;
  const ocupacion = datos?.ocupacion;
  const estancias = datos?.estancias ?? [];
  const suscripciones = datos?.suscripciones ?? [];
  const dia = datos?.fecha ?? fecha;
  const diaLegible = dia ? fechaLarga(diaDesdeISO(dia)) : '';

  const cobradas = estancias.filter((fila) => fila.estado === 'FINALIZADA').length;

  const metricas = [
    {
      etiqueta: 'Ingresos del día',
      valor: moneda(ingresos?.total ?? 0),
      sufijo: 'MXN',
      detalle: ingresos
        ? `${conteo(ingresos.pagos, 'pago', 'pagos')} + ${conteo(
            ingresos.suscripciones?.ventas ?? 0,
            'suscripción',
            'suscripciones',
          )} · Efectivo ${moneda(ingresos.porMetodo?.EFECTIVO?.total ?? 0)} · Tarjeta ${moneda(
            ingresos.porMetodo?.TARJETA?.total ?? 0,
          )}`
        : 'Sin cargar',
    },
    {
      etiqueta: 'Estancias cobradas',
      valor: numero(ingresos?.pagos ?? 0),
      detalle: `${conteo(cobradas, 'estancia', 'estancias')} en el historial`,
    },
    {
      etiqueta: 'Suscripciones cobradas',
      valor: moneda(ingresos?.suscripciones?.total ?? 0),
      sufijo: 'MXN',
      detalle: ingresos?.suscripciones
        ? `${conteo(ingresos.suscripciones.ventas, 'suscripción', 'suscripciones')} · Efectivo ${moneda(
            ingresos.suscripciones.porMetodo?.EFECTIVO?.total ?? 0,
          )} · Tarjeta ${moneda(ingresos.suscripciones.porMetodo?.TARJETA?.total ?? 0)}`
        : 'Sin cobros de suscripciones',
    },
    {
      etiqueta: 'Ticket promedio',
      valor: ingresos?.pagos ? moneda(ingresos.ticketPromedio) : '—',
      sufijo: ingresos?.pagos ? 'MXN' : undefined,
      detalle: 'Por pago confirmado',
    },
    {
      etiqueta: 'Ocupación promedio',
      valor: ocupacion?.hayDatos ? porcentaje(ocupacion.porcentaje) : 'Sin datos',
      detalle: ocupacion?.hayDatos
        ? `${numero(ocupacion.cajonesTotales)} cajones · ${numero(
            ocupacion.minutosOcupados,
          )} de ${numero(ocupacion.minutosDisponibles)} min-cajón`
        : 'El día aún no tiene minutos transcurridos',
    },
  ];

  function alCambiarFecha(evento) {
    const nueva = evento.target.value;
    setFecha(nueva);

    if (!nueva) return;

    setAnuncio(`Reporte de ${fechaLarga(diaDesdeISO(nueva))}.`);
    recargar(() => getReporteDia(nueva));
  }

  function actualizar() {
    setAnuncio('Actualizando el reporte.');
    recargar();
  }

  return (
    <section aria-labelledby="reportes-titulo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="reportes-titulo"
            ref={refTitulo}
            tabIndex={-1}
            className="text-lg font-semibold tracking-[-0.01em] text-ink outline-none"
          >
            Reportes
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            {diaLegible || 'Selecciona un día'}
          </p>
        </div>

        <div className="flex items-end gap-2">
          <TextField
            id="reporte-fecha"
            etiqueta="Día"
            type="date"
            value={fecha}
            onChange={alCambiarFecha}
            max={fechaISODia()}
            className="w-[164px]"
          />
          <Button
            tamano={52}
            onClick={actualizar}
            disabled={cargando}
            aria-label={cargando ? 'Actualizando reporte' : 'Actualizar reporte'}
          >
            <RefreshCw size={16} aria-hidden="true" className={cargando ? 'animate-spin' : undefined} />
            <span className="hidden sm:inline">Actualizar</span>
          </Button>
          <Button
            tamano={52}
            disabled={!datos || estancias.length === 0}
            onClick={() => exportarCSV(estancias, dia)}
            aria-label="Exportar reporte a CSV"
            title="Exportar CSV"
          >
            <Download size={16} aria-hidden="true" />
            <span className="hidden sm:inline">CSV</span>
          </Button>
          <Button
            tamano={52}
            disabled={!datos}
            onClick={() => exportarPDF(datos)}
            aria-label="Exportar reporte a PDF"
            title="Exportar PDF"
          >
            <FileText size={16} aria-hidden="true" />
            <span className="hidden sm:inline">PDF</span>
          </Button>
        </div>
      </div>

      {error && (
        <Aviso className="mt-4">
          {error} Usa «Actualizar» para reintentar.
        </Aviso>
      )}

      <PanelMetricas
        className="mt-4"
        etiqueta={`Indicadores del ${diaLegible || 'día'}`}
        metricas={metricas}
      />

      <section
        aria-labelledby="historial-titulo"
        className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="historial-titulo" className="text-sm font-semibold text-ink">
            Historial de estancias
          </h3>
          <p className="text-xs text-ink-3">
            {conteo(estancias.length, 'estancia', 'estancias')}
          </p>
        </div>

        <TablaDatos
          className="mt-3"
          titulo={`Historial de estancias del ${diaLegible || 'día'}`}
          columnas={COLUMNAS(dia)}
          filas={estancias}
          claveFila="id"
          cargando={cargando && !datos}
          cargandoTexto="Cargando el historial…"
          vacio={<p className="text-sm text-ink-3">Sin estancias para este día.</p>}
        />
      </section>

      <section
        aria-labelledby="subs-dia-titulo"
        className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="subs-dia-titulo" className="text-sm font-semibold text-ink">
            Suscripciones cobradas
          </h3>
          <p className="text-xs text-ink-3">
            {moneda(ingresos?.suscripciones?.total ?? 0)} en suscripciones
          </p>
        </div>

        <TablaDatos
          className="mt-3"
          titulo={`Suscripciones cobradas del ${diaLegible || 'día'}`}
          columnas={COLUMNAS_SUBS}
          filas={suscripciones}
          claveFila="id"
          cargando={cargando && !datos}
          cargandoTexto="Cargando las suscripciones…"
          vacio={<p className="text-sm text-ink-3">Sin cobros de suscripciones este día.</p>}
        />
      </section>

      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </section>
  );
}
