/**
 * imprimirArqueo.js
 * Genera e imprime (o descarga) el Ticket de Arqueo de Caja en PDF.
 */

export function imprimirArqueo(datos) {
  const generado  = new Date().toLocaleString('es-MX');
  const efectivo  = Number(datos.porMetodo?.EFECTIVO?.total ?? 0).toFixed(2);
  const tarjeta   = Number(datos.porMetodo?.TARJETA?.total  ?? 0).toFixed(2);
  const total     = Number(datos.montoAcumulado ?? 0).toFixed(2);
  const inicio    = datos.inicioTurno
    ? new Date(datos.inicioTurno).toLocaleString('es-MX')
    : '—';

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Ticket de Arqueo</title>
  <style>
    @page { size: 80mm auto; margin: 6mm; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Courier New',Courier,monospace; font-size:9pt; color:#111; }
    .center { text-align:center; }
    .bold   { font-weight:700; }
    .sep    { border-top:1px dashed #999; margin:5px 0; }
    .fila   { display:flex; justify-content:space-between; gap:4px; padding:1.5px 0; }
    .total  { font-size:12pt; font-weight:700; border-top:2px solid #111; padding-top:4px; margin-top:4px; }
    @media print { body { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
  </style>
</head>
<body>
  <p class="center bold" style="font-size:12pt">ParkControl</p>
  <p class="center" style="font-size:8pt">Sistema de Gestión de Estacionamiento</p>
  <div class="sep"></div>
  <p class="center bold">TICKET DE ARQUEO DE CAJA</p>
  <p class="center" style="font-size:8pt">${generado}</p>
  <div class="sep"></div>

  <div class="fila"><span>Inicio de turno:</span><span>${inicio}</span></div>
  <div class="fila"><span>Entradas registradas:</span><span>${datos.totalEntradas}</span></div>
  <div class="fila"><span>Cobros realizados:</span><span>${datos.totalCobros}</span></div>
  <div class="sep"></div>

  <div class="fila"><span>Efectivo:</span><span>$${efectivo}</span></div>
  <div class="fila"><span>Tarjeta:</span><span>$${tarjeta}</span></div>
  <div class="fila"><span>Suscripciones (${datos.suscripciones?.ventas ?? 0}):</span><span>$${Number(datos.suscripciones?.total ?? 0).toFixed(2)}</span></div>
  <div class="sep"></div>

  <div class="fila total"><span>TOTAL EN CAJA:</span><span>$${total}</span></div>
  <div class="sep"></div>
  <p class="center" style="font-size:7pt; margin-top:4px">Documento generado automáticamente</p>

  <script>
    window.onload = function() { window.print(); window.onafterprint = () => window.close(); };
  <\/script>
</body>
</html>`;

  const ventana = window.open('', 'arqueo', 'width=380,height=560');
  if (!ventana) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'ticket-arqueo.html'; a.click();
    URL.revokeObjectURL(url);
    return;
  }
  ventana.document.write(html);
  ventana.document.close();
}
