/**
 * tarifas.js
 * Router Express para la política tarifaria y las promociones (Rol: Administrador).
 *
 * Los cambios son efectivos de inmediato: la cotización de salida y el cobro
 * leen la misma configuración, así que el precio que ve la caja es el vigente.
 */

import { Router } from 'express';
import {
  obtenerTarifas,
  actualizarTarifas,
  crearDescuento,
  actualizarDescuento,
} from '../data/almacenamiento.js';

const router = Router();

function responderError(res, err) {
  return res.status(err.codigoHttp ?? 500).json({
    ok: false,
    mensaje: err.message,
  });
}

// ---------------------------------------------------------------------------
// GET /api/tarifas
// Política vigente + promociones (activas primero).
// ---------------------------------------------------------------------------
router.get('/', async (_req, res) => {
  try {
    const tarifas = await obtenerTarifas();
    return res.json({ ok: true, data: tarifas });
  } catch (err) {
    return responderError(res, err);
  }
});

// ---------------------------------------------------------------------------
// PUT /api/tarifas
// Body: { tarifaBaseHora?, cuotaFraccion15?, tarifaNocturnaFija?, tarifaMoto?, inicioDiurno?, finDiurno? }
// tarifaMoto (RN-12): tarifa para motocicletas; solo aplica a MOTOCICLETA,
// nunca a un automóvil, y no es una promoción. Omitida conserva su valor.
// Devuelve la política completa para refrescar la comparación vigente/nuevo.
// ---------------------------------------------------------------------------
router.put('/', async (req, res) => {
  try {
    const tarifas = await actualizarTarifas(req.body ?? {});
    return res.json({ ok: true, data: tarifas });
  } catch (err) {
    return responderError(res, err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/tarifas/descuentos
// Body: { nombre, porcentaje, tipoVehiculoAplicable? }
// tipoVehiculoAplicable (RN-12): p.ej. 'MOTOCICLETA' restringe la promoción
// a ese tipo de vehículo registrado; no se podrá aplicar a un automóvil.
// ---------------------------------------------------------------------------
router.post('/descuentos', async (req, res) => {
  const { nombre, porcentaje, tipoVehiculoAplicable } = req.body ?? {};

  if (!nombre || porcentaje === undefined) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campos requeridos: nombre, porcentaje',
    });
  }

  try {
    const tarifas = await crearDescuento({ nombre, porcentaje, tipoVehiculoAplicable });
    return res.status(201).json({ ok: true, data: tarifas });
  } catch (err) {
    return responderError(res, err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /api/tarifas/descuentos/:id
// Body: { nombre?, porcentaje?, activo?, tipoVehiculoAplicable? }
// ---------------------------------------------------------------------------
router.patch('/descuentos/:id', async (req, res) => {
  try {
    const tarifas = await actualizarDescuento(req.params.id, req.body ?? {});
    return res.json({ ok: true, data: tarifas });
  } catch (err) {
    return responderError(res, err);
  }
});

export default router;
