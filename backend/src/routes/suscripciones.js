/**
 * suscripciones.js
 * Router Express para clientes frecuentes / abonados (RF-05 / RF-06).
 */

import { Router } from 'express';
import {
  obtenerSuscripciones,
  buscarSuscripcionPorPlaca,
  crearSuscripcion,
  renovarSuscripcion,
  calcularArqueoCaja,
} from '../data/almacenamiento.js';

const router = Router();

function err(res, e) {
  return res.status(e.codigoHttp ?? 500).json({ ok: false, mensaje: e.message });
}

// GET /api/suscripciones?soloActivas=true
router.get('/', async (req, res) => {
  try {
    const soloActivas = req.query.soloActivas === 'true';
    const lista = await obtenerSuscripciones({ soloActivas });
    return res.json({ ok: true, data: lista });
  } catch (e) { return err(res, e); }
});

// GET /api/suscripciones/placa/:placa  — badge en caja
router.get('/placa/:placa', async (req, res) => {
  try {
    const sub = await buscarSuscripcionPorPlaca(req.params.placa);
    return res.json({ ok: true, data: sub });
  } catch (e) { return err(res, e); }
});

// POST /api/suscripciones
router.post('/', async (req, res) => {
  const {
    nombre, telefono, placa, tipoVehiculo,
    tipoPlan, cantidadPeriodos,
    fechaInicio, fechaVencimiento,
    montoPagado, metodoCobro,
  } = req.body ?? {};

  if (!nombre || !placa || !tipoPlan || !fechaInicio || !fechaVencimiento) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campos requeridos: nombre, placa, tipoPlan, fechaInicio, fechaVencimiento',
    });
  }
  try {
    const nueva = await crearSuscripcion({
      nombre, telefono, placa, tipoVehiculo,
      tipoPlan, cantidadPeriodos,
      fechaInicio, fechaVencimiento,
      montoPagado, metodoCobro,
    });
    return res.status(201).json({ ok: true, data: nueva });
  } catch (e) { return err(res, e); }
});

// PATCH /api/suscripciones/:id  — renovar o archivar
router.patch('/:id', async (req, res) => {
  try {
    const actualizada = await renovarSuscripcion(req.params.id, req.body ?? {});
    return res.json({ ok: true, data: actualizada });
  } catch (e) { return err(res, e); }
});

// GET /api/suscripciones/arqueo?desde=ISO  — arqueo de caja
router.get('/arqueo', async (req, res) => {
  try {
    const resumen = await calcularArqueoCaja(req.query.desde ?? null);
    return res.json({ ok: true, data: resumen });
  } catch (e) { return err(res, e); }
});

export default router;
