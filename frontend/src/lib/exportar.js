/**
 * exportar.js
 * Funciones de exportación de reportes a CSV y PDF (RF-08).
 * Sin dependencias externas: CSV nativo y PDF via window.print().
 */

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Envuelve un valor en comillas si contiene comas, saltos o comillas. */
function csvCelda(valor) {
  const str = valor === null || valor === undefined ? '' : String(valor);
  return str.includes(',') || str.includes('"') || str.includes('\n')
    ? `"${str.replace(/"/g, '""')}"`
    : str;
}

/**
 * Genera y descarga un CSV con el historial de estancias.
 * @param {Array}  estancias - Array del endpoint GET /api/reportes/dia
 * @param {string} dia       - "2026-11-21" para el nombre del archivo
 */
export function exportarCSV(estancias, dia) {
  const ENCABEZADOS = [
    'Folio', 'Placa', 'Tipo Vehículo', 'Cajón',
    'Entrada', 'Salida', 'Tiempo (min)',
    'Subtotal', 'IVA', 'Total', 'Método de pago', 'Estado',
  ];

  const filas = estancias.map((e) => [
    e.folioPago ?? e.id,
    e.placa,
    e.tipoVehiculo,
    e.codigoCajon,
    e.fechaEntrada ? new Date(e.fechaEntrada).toLocaleString('es-MX') : '',
    e.fechaSalida  ? new Date(e.fechaSalida).toLocaleString('es-MX')  : '',
    e.minutos ?? '',
    e.subtotal ?? '',
    e.iva      ?? '',
    e.monto    ?? '',
    e.metodoPago ?? '',
    e.estado === 'ACTIVA' ? 'En curso' : 'Cobrada',
  ]);

  const contenido = [ENCABEZADOS, ...filas]
    .map((fila) => fila.map(csvCelda).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + contenido], { type: 'text/csv;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `reporte-parkcontrol-${dia}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// PDF (via ventana de impresión del navegador)
// ---------------------------------------------------------------------------

function fmt(val, tipo = 'texto') {
  if (val === null || val === undefined) return '—';
  if (tipo === 'moneda') return `$${Number(val).toFixed(2)}`;
  if (tipo === 'fecha') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleString('es-MX');
  }
  return String(val);
}

/**
 * Genera e imprime (o descarga como PDF) el reporte del día.
 * @param {{ ingresos, ocupacion, estancias, fecha }} reporte
 */
export function exportarPDF(reporte) {
  const { ingresos, ocupacion, estancias = [], fecha } = reporte;

  const diaLegible = new Date(fecha + 'T12:00:00').toLocaleDateString('es-MX', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const filas = estancias
    .map(
      (e) => `
      <tr>
        <td>${fmt(e.placa)}</td>
        <td>${fmt(e.codigoCajon)}</td>
        <td style="white-space:nowrap">${fmt(e.fechaEntrada, 'fecha')}</td>
        <td style="white-space:nowrap">${e.fechaSalida ? fmt(e.fechaSalida, 'fecha') : '—'}</td>
        <td class="num">${e.minutos != null ? e.minutos + ' min' : '—'}</td>
        <td class="num">${fmt(e.monto, 'moneda')}</td>
        <td>${fmt(e.metodoPago)}</td>
        <td>${e.estado === 'ACTIVA' ? 'En curso' : 'Cobrada'}</td>
      </tr>`,
    )
    .join('');

  const efectivo = ingresos?.porMetodo?.EFECTIVO?.total ?? 0;
  const tarjeta  = ingresos?.porMetodo?.TARJETA?.total  ?? 0;
  const subsTotal = ingresos?.suscripciones?.total ?? 0;
  const subsVentas = ingresos?.suscripciones?.ventas ?? 0;
  const ocupPct  = ocupacion?.hayDatos ? `${Number(ocupacion.porcentaje).toFixed(1)} %` : '—';

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Reporte ParkControl – ${fecha}</title>
  <style>
    @page { size: A4 landscape; margin: 15mm 12mm; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Segoe UI',system-ui,sans-serif; font-size:9pt; color:#111; }
    header { display:flex; justify-content:space-between; align-items:flex-end;
             border-bottom:2px solid #1d4ed8; padding-bottom:6px; margin-bottom:12px; }
    .logo  { font-size:16pt; font-weight:700; color:#1d4ed8; }
    .logo span { color:#111; }
    .subtitulo { font-size:8pt; text-align:right; color:#6b7280; line-height:1.4; }
    .resumen   { display:grid; grid-template-columns:repeat(5,1fr); gap:8px; margin-bottom:14px; }
    .tarjeta   { border:1px solid #e5e7eb; border-radius:6px; padding:8px 10px; }
    .tarjeta .etiqueta { font-size:7.5pt; color:#6b7280; text-transform:uppercase; letter-spacing:.04em; }
    .tarjeta .valor    { font-size:14pt; font-weight:700; color:#1d4ed8; margin-top:2px; font-variant-numeric:tabular-nums; }
    table  { width:100%; border-collapse:collapse; }
    th,td  { padding:4px 6px; border-bottom:1px solid #e5e7eb; text-align:left; vertical-align:middle; }
    th     { font-size:7pt; text-transform:uppercase; letter-spacing:.05em; color:#6b7280; background:#f8fafc; }
    .num   { text-align:right; font-variant-numeric:tabular-nums; }
    footer { margin-top:10px; border-top:1px solid #e5e7eb; padding-top:6px; font-size:7pt; color:#9ca3af; text-align:center; }
    @media print { body { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
  </style>
</head>
<body>
  <header>
    <div class="logo">Park<span>Control</span></div>
    <div class="subtitulo">Reporte de operaciones<br/>${diaLegible}</div>
  </header>

  <div class="resumen">
    <div class="tarjeta">
      <div class="etiqueta">Ingresos del día</div>
      <div class="valor">$${Number(ingresos?.total ?? 0).toFixed(2)}</div>
    </div>
    <div class="tarjeta">
      <div class="etiqueta">Cobros realizados</div>
      <div class="valor">${ingresos?.pagos ?? 0}</div>
    </div>
    <div class="tarjeta">
      <div class="etiqueta">Suscripciones</div>
      <div class="valor" style="font-size:12pt">$${Number(subsTotal).toFixed(2)}</div>
      <div class="etiqueta" style="margin-top:2px">${subsVentas} cobradas</div>
    </div>
    <div class="tarjeta">
      <div class="etiqueta">Efectivo / Tarjeta</div>
      <div class="valor" style="font-size:11pt">$${Number(efectivo).toFixed(2)} / $${Number(tarjeta).toFixed(2)}</div>
    </div>
    <div class="tarjeta">
      <div class="etiqueta">Ocupación promedio</div>
      <div class="valor">${ocupPct}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Placa</th><th>Cajón</th><th>Entrada</th><th>Salida</th>
        <th class="num">Tiempo</th><th class="num">Total</th><th>Método</th><th>Estado</th>
      </tr>
    </thead>
    <tbody>${filas}</tbody>
  </table>

  <footer>ParkControl · Reporte generado el ${new Date().toLocaleString('es-MX')} · Uso interno</footer>

  <script>
    window.onload = function() { window.print(); window.onafterprint = () => window.close(); };
  <\/script>
</body>
</html>`;

  const ventana = window.open('', `reporte-${fecha}`, 'width=900,height=700');
  if (!ventana) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `reporte-parkcontrol-${fecha}.html`; a.click();
    URL.revokeObjectURL(url);
    return;
  }
  ventana.document.write(html);
  ventana.document.close();
}
