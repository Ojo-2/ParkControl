/**
 * infraestructura.js
 * Router Express para la gestión de pisos y cajones (RF-11 / RN-10).
 *
 * Límites operativos:
 *   - Máximo 10 pisos en total.
 *   - Máximo 50 cajones por piso.
 */

import { Router } from 'express';
import {
  obtenerEstadoMatriz,
  obtenerPisos,
  crearPiso,
  crearCajon,
  cambiarEstadoCajon,
  eliminarCajon,
} from '../data/almacenamiento.js';

const router = Router();

function respErr(res, err) {
  return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
}

// ---------------------------------------------------------------------------
// GET /api/infraestructura/cajones
// Retorna todos los cajones agrupados por piso con sus estados actuales.
// ---------------------------------------------------------------------------
router.get('/cajones', async (_req, res) => {
  try {
    const { pisos, cajones } = await obtenerEstadoMatriz();

    const matrizPorPiso = pisos.map((piso) => ({
      ...piso,
      cajones: cajones.filter((c) => c.pisoId === piso.id),
      resumen: {
        total:         cajones.filter((c) => c.pisoId === piso.id).length,
        disponibles:   cajones.filter((c) => c.pisoId === piso.id && c.estado === 'DISPONIBLE').length,
        ocupados:      cajones.filter((c) => c.pisoId === piso.id && c.estado === 'OCUPADO').length,
        mantenimiento: cajones.filter((c) => c.pisoId === piso.id && c.estado === 'MANTENIMIENTO').length,
      },
    }));

    return res.json({ ok: true, data: matrizPorPiso });
  } catch (err) {
    return respErr(res, err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/infraestructura/cajones
// Crea un nuevo cajón (Rol: Administrador). Límite: 50 por piso.
// Body: { pisoId, codigo, categoria }
// ---------------------------------------------------------------------------
router.post('/cajones', async (req, res) => {
  const { pisoId, codigo, categoria } = req.body;

  if (!pisoId || !codigo || !categoria) {
    return res.status(400).json({
      ok:      false,
      mensaje: 'Campos requeridos: pisoId, codigo, categoria',
    });
  }

  try {
    const nuevoCajon = await crearCajon({ pisoId, codigo, categoria });
    return res.status(201).json({ ok: true, data: nuevoCajon });
  } catch (err) {
    return respErr(res, err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /api/infraestructura/cajones/:id
// Cambia el estado operativo entre DISPONIBLE y MANTENIMIENTO.
// Body: { estado }
// ---------------------------------------------------------------------------
router.patch('/cajones/:id', async (req, res) => {
  const { estado } = req.body ?? {};

  if (!estado) {
    return res.status(400).json({ ok: false, mensaje: 'Campo requerido: estado' });
  }

  try {
    const cajon = await cambiarEstadoCajon(req.params.id, estado);
    return res.json({ ok: true, data: cajon });
  } catch (err) {
    return respErr(res, err);
  }
});

// ---------------------------------------------------------------------------
// DELETE /api/infraestructura/cajones/:id
// Da de baja el cajón del inventario (Rol: Administrador).
// ---------------------------------------------------------------------------
router.delete('/cajones/:id', async (req, res) => {
  try {
    const baja = await eliminarCajon(req.params.id);
    return res.json({ ok: true, data: baja });
  } catch (err) {
    return respErr(res, err);
  }
});

// ---------------------------------------------------------------------------
// GET /api/infraestructura/pisos
// Lista todos los pisos registrados.
// ---------------------------------------------------------------------------
router.get('/pisos', async (_req, res) => {
  try {
    const pisos = await obtenerPisos();
    return res.json({ ok: true, data: pisos });
  } catch (err) {
    return respErr(res, err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/infraestructura/pisos
// Crea un nuevo piso (Rol: Administrador). Límite: máximo 10 pisos.
// Body: { nombre }
// ---------------------------------------------------------------------------
router.post('/pisos', async (req, res) => {
  const { nombre } = req.body ?? {};

  if (!nombre) {
    return res.status(400).json({ ok: false, mensaje: 'Campo requerido: nombre' });
  }

  try {
    const piso = await crearPiso({ nombre });
    return res.status(201).json({ ok: true, data: piso });
  } catch (err) {
    return respErr(res, err);
  }
});

export default router;
