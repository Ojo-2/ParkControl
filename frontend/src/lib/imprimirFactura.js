/**
 * imprimirFactura.js
 * Genera e imprime (o descarga) un Comprobante Fiscal / CFDI simulado en PDF.
 * Estrategia: ventana emergente con HTML estilizado → window.print().
 *
 * @param {{ pago: object, datosFiscales: object }} opciones
 */

const REGIMENES = {
  601: '601 – General de Ley Personas Morales',
  603: '603 – Personas Morales con fines no lucrativos',
  605: '605 – Sueldos y Salarios',
  612: '612 – Personas Físicas con Actividades Empresariales',
  626: '626 – Régimen Simplificado de Confianza (RESICO)',
  616: '616 – Sin Obligaciones Fiscales',
};

const USOS_CFDI = {
  G01: 'G01 – Adquisición de mercancías',
  G03: 'G03 – Gastos en general',
  CP01: 'CP01 – Pagos',
  P01: 'P01 – Por definir',
};

function escHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmt(val) {
  return Number.isFinite(Number(val)) ? `$${Number(val).toFixed(2)}` : '—';
}

export function imprimirFactura({ pago, datosFiscales }) {
  const fecha = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(pago.creadoEn ?? Date.now()));

  // UUID fiscal simulado — en producción lo emite el SAT
  const uuid = pago.facturacion?.tokenAutofacturacion
    ?? `SIM-${pago.id}-${Date.now()}`;

  const regimen = REGIMENES[datosFiscales.regimenFiscal] ?? datosFiscales.regimenFiscal;
  const usoCfdi = USOS_CFDI[datosFiscales.usoCFDI] ?? datosFiscales.usoCFDI;

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Factura CFDI – ${escHtml(pago.id)}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm 14mm; }
    *     { box-sizing: border-box; margin: 0; padding: 0; }
    body  { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 10pt; color: #111; }

    header {
      display: flex; justify-content: space-between; align-items: flex-end;
      border-bottom: 2px solid #1d4ed8; padding-bottom: 8px; margin-bottom: 14px;
    }
    .logo      { font-size: 20pt; font-weight: 800; color: #1d4ed8; }
    .logo span { color: #111; }
    .doc-info  { text-align: right; font-size: 8pt; color: #6b7280; line-height: 1.5; }

    .seccion   { margin-bottom: 12px; }
    .seccion h2 { font-size: 8.5pt; font-weight: 700; text-transform: uppercase;
                  letter-spacing: .06em; color: #6b7280; border-bottom: 1px solid #e5e7eb;
                  padding-bottom: 3px; margin-bottom: 6px; }

    .grid2     { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .dato      { margin-bottom: 4px; }
    .dato .et  { font-size: 7.5pt; color: #9ca3af; display: block; }
    .dato .vl  { font-size: 10pt; font-weight: 600; color: #111; }

    table      { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th,td      { padding: 5px 7px; border-bottom: 1px solid #e5e7eb; }
    th         { font-size: 8pt; text-transform: uppercase; letter-spacing: .04em;
                 color: #6b7280; background: #f9fafb; }
    td.num     { text-align: right; font-variant-numeric: tabular-nums; }

    .totales   { width: 240px; margin-left: auto; margin-top: 6px; }
    .totales .fila { display: flex; justify-content: space-between; padding: 3px 0; font-size: 10pt; }
    .totales .total { border-top: 2px solid #111; padding-top: 5px; font-size: 12pt; font-weight: 800; }

    .uuid-box  { margin-top: 14px; border: 1px dashed #9ca3af; padding: 8px 10px;
                 border-radius: 4px; font-size: 7.5pt; color: #6b7280; }
    .uuid-box strong { font-family: monospace; font-size: 9pt; color: #111; }

    .leyenda   { margin-top: 10px; font-size: 7pt; color: #9ca3af; text-align: center;
                 border-top: 1px solid #e5e7eb; padding-top: 8px; }

    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>

<header>
  <div>
    <div class="logo">Park<span>Control</span></div>
    <div style="font-size:8pt;color:#6b7280;margin-top:2px">
      RFC Emisor: PARK260101XXX<br/>
      Estacionamiento ParkControl
    </div>
  </div>
  <div class="doc-info">
    <strong>COMPROBANTE FISCAL DIGITAL (CFDI)</strong><br/>
    Folio: ${escHtml(pago.id)}<br/>
    Fecha de emisión: ${escHtml(fecha)}<br/>
    Versión: 4.0 (simulado)
  </div>
</header>

<div class="grid2">
  <!-- Datos del receptor -->
  <div class="seccion">
    <h2>Datos del receptor</h2>
    <div class="dato"><span class="et">RFC Receptor</span><span class="vl">${escHtml(datosFiscales.rfc)}</span></div>
    <div class="dato"><span class="et">Nombre / Razón Social</span><span class="vl">${escHtml(datosFiscales.razonSocial)}</span></div>
    <div class="dato"><span class="et">Código Postal</span><span class="vl">${escHtml(datosFiscales.codigoPostal)}</span></div>
    <div class="dato"><span class="et">Régimen Fiscal</span><span class="vl">${escHtml(regimen)}</span></div>
    <div class="dato"><span class="et">Uso del CFDI</span><span class="vl">${escHtml(usoCfdi)}</span></div>
  </div>

  <!-- Datos del vehículo / estancia -->
  <div class="seccion">
    <h2>Detalle de la estancia</h2>
    <div class="dato"><span class="et">Placa</span><span class="vl" style="font-family:monospace">${escHtml(pago.placa)}</span></div>
    <div class="dato"><span class="et">Cajón</span><span class="vl">${escHtml(pago.codigoCajon)}</span></div>
    <div class="dato"><span class="et">Tiempo total</span><span class="vl">${escHtml(String(pago.tiempoTotalMinutos))} min</span></div>
    <div class="dato"><span class="et">Método de pago</span><span class="vl">${escHtml(pago.detallesPago?.metodoPago ?? '—')}</span></div>
  </div>
</div>

<!-- Conceptos -->
<div class="seccion">
  <h2>Conceptos</h2>
  <table>
    <thead>
      <tr><th>Descripción</th><th class="num">Importe</th></tr>
    </thead>
    <tbody>
      <tr>
        <td>Servicio de estacionamiento – ${escHtml(pago.placa)}</td>
        <td class="num">${fmt(pago.cobro?.subtotal)}</td>
      </tr>
      ${pago.cobro?.descuento ? `
      <tr>
        <td>Descuento aplicado – ${escHtml(pago.cobro.descuento.nombre ?? '')} (−${escHtml(String(pago.cobro.descuento.porcentaje ?? ''))}%)</td>
        <td class="num">−${fmt(pago.cobro.descuento.monto)}</td>
      </tr>` : ''}
      ${pago.cobro?.suscripcion ? `
      <tr>
        <td>Abonado activo – ${escHtml(pago.cobro.suscripcion.titular ?? '')} (Suscripción vigente)</td>
        <td class="num">$0.00</td>
      </tr>` : ''}
    </tbody>
  </table>
</div>

<!-- Totales -->
<div class="totales">
  <div class="fila"><span>Subtotal</span><span>${fmt(pago.cobro?.subtotal)}</span></div>
  <div class="fila"><span>IVA (16%)</span><span>${fmt(pago.cobro?.iva)}</span></div>
  <div class="fila total"><span>TOTAL</span><span>${fmt(pago.cobro?.montoTotal)} MXN</span></div>
</div>

<!-- UUID fiscal simulado -->
<div class="uuid-box">
  <div>Folio Fiscal (UUID simulado):</div>
  <strong>${escHtml(uuid)}</strong>
  <div style="margin-top:4px;font-size:7pt">
    Este comprobante es generado por ParkControl como referencia interna.
    Para CFDI timbrado con validez fiscal ante el SAT, solicita factura oficial.
  </div>
</div>

<div class="leyenda">
  ParkControl · Comprobante generado el ${escHtml(fecha)} · Solo para efectos de control interno
</div>

<script>
  window.onload = function() { window.print(); window.onafterprint = () => window.close(); };
<\/script>
</body>
</html>`;

  const ventana = window.open('', `factura-${pago.id}`, 'width=700,height=900');
  if (!ventana) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `factura-cfdi-${pago.id}.html`; a.click();
    URL.revokeObjectURL(url);
    return;
  }
  ventana.document.write(html);
  ventana.document.close();
}

// ---------------------------------------------------------------------------
// Comprobante fiscal de suscripción
// ---------------------------------------------------------------------------

const ETIQUETAS_PLAN = {
  MENSUAL:    'Mensual',
  TRIMESTRAL: 'Trimestral',
  ANUAL:      'Anual',
};

/**
 * Genera e imprime (o descarga) un Comprobante Fiscal / CFDI simulado
 * para el alta de una suscripción / membresía de estacionamiento.
 *
 * @param {{
 *   suscripcion: object,   — objeto devuelto por POST /api/suscripciones
 *   datosFiscales: object  — { rfc, razonSocial, codigoPostal, regimenFiscal, usoCFDI }
 * }} opciones
 */
export function imprimirFacturaSuscripcion({ suscripcion, datosFiscales }) {
  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(ahora);

  const uuid = `SIM-SUB-${suscripcion.id ?? Date.now()}`;

  const regimen = REGIMENES[datosFiscales.regimenFiscal] ?? datosFiscales.regimenFiscal ?? '—';
  const usoCfdi = USOS_CFDI[datosFiscales.usoCFDI]       ?? datosFiscales.usoCFDI       ?? '—';

  const monto     = Number(suscripcion.montoPagado ?? 0);
  const subtotal  = Math.round((monto / 1.16) * 100) / 100;
  const iva       = Math.round((monto - subtotal) * 100) / 100;

  const planLabel = ETIQUETAS_PLAN[suscripcion.tipoPlan] ?? suscripcion.tipoPlan ?? '—';
  const venceStr  = suscripcion.fechaVencimiento
    ? new Date(suscripcion.fechaVencimiento).toLocaleDateString('es-MX')
    : '—';
  const inicioStr = suscripcion.fechaInicio
    ? new Date(suscripcion.fechaInicio).toLocaleDateString('es-MX')
    : '—';

  const concepto = `Suscripción ${planLabel} de estacionamiento – Placa ${escHtml(suscripcion.placa ?? '—')}`;

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Factura Suscripción – ${escHtml(suscripcion.id ?? '')}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm 14mm; }
    *     { box-sizing: border-box; margin: 0; padding: 0; }
    body  { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 10pt; color: #111; }

    header {
      display: flex; justify-content: space-between; align-items: flex-end;
      border-bottom: 2px solid #1d4ed8; padding-bottom: 8px; margin-bottom: 14px;
    }
    .logo      { font-size: 20pt; font-weight: 800; color: #1d4ed8; }
    .logo span { color: #111; }
    .doc-info  { text-align: right; font-size: 8pt; color: #6b7280; line-height: 1.5; }

    .seccion    { margin-bottom: 12px; }
    .seccion h2 { font-size: 8.5pt; font-weight: 700; text-transform: uppercase;
                  letter-spacing: .06em; color: #6b7280; border-bottom: 1px solid #e5e7eb;
                  padding-bottom: 3px; margin-bottom: 6px; }
    .grid2      { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
    .dato       { margin-bottom: 4px; }
    .dato .et   { font-size: 7.5pt; color: #9ca3af; display: block; }
    .dato .vl   { font-size: 10pt; font-weight: 600; color: #111; }

    table  { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th,td  { padding: 5px 7px; border-bottom: 1px solid #e5e7eb; }
    th     { font-size: 8pt; text-transform: uppercase; letter-spacing: .04em;
             color: #6b7280; background: #f9fafb; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }

    .totales      { width: 240px; margin-left: auto; margin-top: 6px; }
    .totales .fila { display: flex; justify-content: space-between; padding: 3px 0; font-size: 10pt; }
    .totales .total { border-top: 2px solid #111; padding-top: 5px; font-size: 12pt; font-weight: 800; }

    .uuid-box  { margin-top: 14px; border: 1px dashed #9ca3af; padding: 8px 10px;
                 border-radius: 4px; font-size: 7.5pt; color: #6b7280; }
    .uuid-box strong { font-family: monospace; font-size: 9pt; color: #111; }

    .vigencia  { margin-top: 10px; border: 1px solid #d1fae5; background: #ecfdf5;
                 padding: 8px 10px; border-radius: 4px; font-size: 9pt; color: #065f46; }

    .leyenda   { margin-top: 10px; font-size: 7pt; color: #9ca3af; text-align: center;
                 border-top: 1px solid #e5e7eb; padding-top: 8px; }

    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>

<header>
  <div>
    <div class="logo">Park<span>Control</span></div>
    <div style="font-size:8pt;color:#6b7280;margin-top:2px">
      RFC Emisor: PARK260101XXX<br/>
      Estacionamiento ParkControl
    </div>
  </div>
  <div class="doc-info">
    <strong>COMPROBANTE FISCAL DIGITAL (CFDI)</strong><br/>
    Folio: ${escHtml(suscripcion.id ?? '—')}<br/>
    Fecha de emisión: ${escHtml(fecha)}<br/>
    Versión: 4.0 (simulado)
  </div>
</header>

<div class="grid2">
  <!-- Datos del receptor -->
  <div class="seccion">
    <h2>Datos del receptor</h2>
    <div class="dato"><span class="et">RFC Receptor</span><span class="vl">${escHtml(datosFiscales.rfc)}</span></div>
    <div class="dato"><span class="et">Nombre / Razón Social</span><span class="vl">${escHtml(datosFiscales.razonSocial)}</span></div>
    <div class="dato"><span class="et">Código Postal</span><span class="vl">${escHtml(datosFiscales.codigoPostal)}</span></div>
    <div class="dato"><span class="et">Régimen Fiscal</span><span class="vl">${escHtml(regimen)}</span></div>
    <div class="dato"><span class="et">Uso del CFDI</span><span class="vl">${escHtml(usoCfdi)}</span></div>
  </div>

  <!-- Datos del suscriptor -->
  <div class="seccion">
    <h2>Datos del suscriptor</h2>
    <div class="dato"><span class="et">Titular</span><span class="vl">${escHtml(suscripcion.nombre ?? '—')}</span></div>
    <div class="dato"><span class="et">Teléfono</span><span class="vl">${escHtml(suscripcion.telefono ?? '—')}</span></div>
    <div class="dato"><span class="et">Placa</span><span class="vl" style="font-family:monospace">${escHtml(suscripcion.placa ?? '—')}</span></div>
    <div class="dato"><span class="et">Tipo de plan</span><span class="vl">${escHtml(planLabel)}</span></div>
    <div class="dato"><span class="et">Método de pago</span><span class="vl">${escHtml(suscripcion.metodoCobro ?? '—')}</span></div>
  </div>
</div>

<!-- Concepto -->
<div class="seccion">
  <h2>Conceptos</h2>
  <table>
    <thead>
      <tr><th>Descripción</th><th class="num">Importe</th></tr>
    </thead>
    <tbody>
      <tr>
        <td>${concepto}</td>
        <td class="num">$${subtotal.toFixed(2)}</td>
      </tr>
    </tbody>
  </table>
</div>

<!-- Totales -->
<div class="totales">
  <div class="fila"><span>Subtotal</span><span>$${subtotal.toFixed(2)}</span></div>
  <div class="fila"><span>IVA (16%)</span><span>$${iva.toFixed(2)}</span></div>
  <div class="fila total"><span>TOTAL</span><span>$${monto.toFixed(2)} MXN</span></div>
</div>

<!-- Vigencia de la membresía -->
<div class="vigencia">
  ✅ <strong>Membresía activa</strong> — Inicio: ${escHtml(inicioStr)} · Vencimiento: ${escHtml(venceStr)}<br/>
  El titular podrá estacionar sin cargo adicional durante la vigencia del plan.
</div>

<!-- UUID fiscal simulado -->
<div class="uuid-box">
  <div>Folio Fiscal (UUID simulado):</div>
  <strong>${escHtml(uuid)}</strong>
  <div style="margin-top:4px;font-size:7pt">
    Este comprobante es generado por ParkControl como referencia interna.
    Para CFDI timbrado con validez fiscal ante el SAT, solicita factura oficial.
  </div>
</div>

<div class="leyenda">
  ParkControl · Comprobante generado el ${escHtml(fecha)} · Solo para efectos de control interno
</div>

<script>
  window.onload = function() { window.print(); window.onafterprint = () => window.close(); };
<\/script>
</body>
</html>`;

  const ventana = window.open('', `factura-sub-${suscripcion.id ?? Date.now()}`, 'width=700,height=900');
  if (!ventana) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `factura-suscripcion-${suscripcion.placa ?? 'sub'}.html`; a.click();
    URL.revokeObjectURL(url);
    return;
  }
  ventana.document.write(html);
  ventana.document.close();
}
