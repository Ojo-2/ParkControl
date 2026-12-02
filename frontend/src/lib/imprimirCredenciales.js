/**
 * imprimirCredenciales.js
 * Genera e imprime (o descarga como PDF) un comprobante de alta de usuario.
 *
 * Estrategia: abre una ventana oculta con HTML estático y lanza window.print().
 * El usuario puede elegir "Guardar como PDF" en el diálogo del sistema operativo.
 * No requiere ninguna dependencia externa.
 *
 * @param {{ nombre: string, usuario: string, contrasena: string,
 *           rol: string, creadoEn?: string }} datos
 */
export function imprimirCredenciales({ nombre, usuario, contrasena, rol, creadoEn }) {
  const fecha = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(creadoEn ? new Date(creadoEn) : new Date());

  const etiquetaRol = rol === 'ADMINISTRADOR' ? 'Administrador' : 'Cajero';

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Credenciales – ${usuario}</title>
  <style>
    @page {
      size: A5 portrait;
      margin: 20mm 18mm;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      font-size: 11pt;
      color: #111827;
      background: #ffffff;
    }

    /* ── Encabezado ── */
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #1d4ed8;
      padding-bottom: 8px;
      margin-bottom: 18px;
    }
    .logo {
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: -0.5px;
      color: #1d4ed8;
    }
    .logo span {
      color: #111827;
    }
    .doc-titulo {
      font-size: 8pt;
      text-align: right;
      color: #6b7280;
      line-height: 1.4;
    }

    /* ── Aviso de confidencialidad ── */
    .aviso {
      background: #fef9c3;
      border: 1px solid #fde047;
      border-radius: 6px;
      padding: 7px 10px;
      font-size: 8.5pt;
      color: #713f12;
      margin-bottom: 18px;
      line-height: 1.4;
    }

    /* ── Tabla de datos ── */
    table {
      width: 100%;
      border-collapse: collapse;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    td {
      padding: 7px 10px;
      border-bottom: 1px solid #e5e7eb;
      vertical-align: middle;
      line-height: 1.3;
    }
    td:first-child {
      width: 38%;
      font-size: 8.5pt;
      font-weight: 600;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    td:last-child {
      font-size: 11pt;
      color: #111827;
    }

    /* contraseña en mono */
    .mono {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12pt;
      letter-spacing: 0.08em;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
    }

    /* badge de rol */
    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font-size: 9pt;
      font-weight: 600;
    }
    .badge-admin {
      background: #dbeafe;
      color: #1e40af;
    }
    .badge-cajero {
      background: #d1fae5;
      color: #065f46;
    }

    /* ── Pie ── */
    footer {
      margin-top: 20px;
      border-top: 1px solid #e5e7eb;
      padding-top: 10px;
      font-size: 7.5pt;
      color: #9ca3af;
      text-align: center;
      line-height: 1.5;
    }

    /* Ocultar todo menos el comprobante al imprimir */
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <header>
    <div class="logo">Park<span>Control</span></div>
    <div class="doc-titulo">
      Comprobante de alta de cuenta<br/>
      Uso interno · Confidencial
    </div>
  </header>

  <div class="aviso">
    ⚠ Documento confidencial. Entrega personalmente al titular y destruye
    este comprobante una vez que el usuario haya cambiado su contraseña.
  </div>

  <table>
    <tr>
      <td>Nombre completo</td>
      <td>${escHtml(nombre)}</td>
    </tr>
    <tr>
      <td>Usuario de acceso</td>
      <td><span class="mono">${escHtml(usuario)}</span></td>
    </tr>
    <tr>
      <td>Contraseña inicial</td>
      <td><span class="mono">${escHtml(contrasena)}</span></td>
    </tr>
    <tr>
      <td>Rol asignado</td>
      <td>
        <span class="badge ${rol === 'ADMINISTRADOR' ? 'badge-admin' : 'badge-cajero'}">
          ${escHtml(etiquetaRol)}
        </span>
      </td>
    </tr>
    <tr>
      <td>Fecha de alta</td>
      <td>${escHtml(fecha)}</td>
    </tr>
  </table>

  <footer>
    ParkControl · Sistema de gestión de estacionamiento<br/>
    Este comprobante se genera una sola vez. Guárdalo en un lugar seguro.
  </footer>

  <script>
    // Disparar impresión automáticamente al cargar y cerrar la ventana al terminar
    window.onload = function () {
      window.print();
      // Algunos navegadores permiten detectar el cierre del diálogo
      window.onafterprint = function () { window.close(); };
    };
  <\/script>
</body>
</html>`;

  const ventana = window.open('', `credenciales-${usuario}`, 'width=600,height=800');
  if (!ventana) {
    // Si el bloqueador de popups impide abrir la ventana, descargar como blob
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `credenciales-${usuario}.html`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  ventana.document.write(html);
  ventana.document.close();
}

/** Escapa caracteres HTML para evitar XSS en el comprobante. */
function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
