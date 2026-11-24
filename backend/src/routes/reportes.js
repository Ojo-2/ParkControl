/**
 * reportes.js
 * Router Express para el reporte diario de caja.
 *
 * Un día sin movimientos responde 200 con importes en cero y `ocupacion
 * .hayDatos` en false: el vacío se comunica en la interfaz, no como error.
 */

import { Router } from 'express';
import { obtenerReporteDia } from '../data/almacenamiento.js';
import { esFechaISOValida } from '../core/metricas.js';

const router = Router();

// ---------------------------------------------------------------------------
// GET /api/reportes/dia?fecha=YYYY-MM-DD
// Sin `fecha` se usa el día en curso.
// ---------------------------------------------------------------------------
router.get('/dia', async (req, res) => {
  const { fecha } = req.query;

  if (fecha !== undefined && !esFechaISOValida(fecha)) {
    return res.status(422).json({
      ok: false,
      mensaje: 'La fecha debe tener el formato YYYY-MM-DD.',
    });
  }

  try {
    const reporte = await obtenerReporteDia(fecha);
    return res.json({ ok: true, data: reporte });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok: false,
      mensaje: err.message,
    });
  }
});

export default router;
