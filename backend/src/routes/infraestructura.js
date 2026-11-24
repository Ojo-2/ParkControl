/**
 * infraestructura.js
 * Router Express para la gestión de pisos y cajones (RF-11 / RN-10).
 */

import { Router } from 'express';
import {
  obtenerEstadoMatriz,
  crearCajon,
  cambiarEstadoCajon,
  eliminarCajon,
} from '../data/almacenamiento.js';

const router = Router();

// ---------------------------------------------------------------------------
// GET /api/infraestructura/cajones
// Retorna todos los cajones agrupados por piso con sus estados actuales.
// ---------------------------------------------------------------------------
router.get('/cajones', async (_req, res) => {
  try {
    const { pisos, cajones } = await obtenerEstadoMatriz();

    // Agrupar cajones por pisoId para facilitar el render del tablero visual
    const matrizPorPiso = pisos.map((piso) => ({
      ...piso,
      cajones: cajones.filter((c) => c.pisoId === piso.id),
      resumen: {
        total:        cajones.filter((c) => c.pisoId === piso.id).length,
        disponibles:  cajones.filter((c) => c.pisoId === piso.id && c.estado === 'DISPONIBLE').length,
        ocupados:     cajones.filter((c) => c.pisoId === piso.id && c.estado === 'OCUPADO').length,
        mantenimiento: cajones.filter((c) => c.pisoId === piso.id && c.estado === 'MANTENIMIENTO').length,
      },
    }));

    return res.json({ ok: true, data: matrizPorPiso });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok:      false,
      mensaje: err.message,
    });
  }
});

// ---------------------------------------------------------------------------
// POST /api/infraestructura/cajones
// Crea un nuevo cajón dinámicamente (Rol: Administrador).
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
    return res.status(err.codigoHttp ?? 500).json({
      ok:      false,
      mensaje: err.message,
    });
  }
});

// ---------------------------------------------------------------------------
// PATCH /api/infraestructura/cajones/:id
// Cambia el estado operativo entre DISPONIBLE y MANTENIMIENTO (Rol: Administrador).
// Un cajón ocupado se rechaza con 409: la estancia sigue en curso.
// Body: { estado }
// ---------------------------------------------------------------------------
router.patch('/cajones/:id', async (req, res) => {
  const { estado } = req.body ?? {};

  if (!estado) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campo requerido: estado',
    });
  }

  try {
    const cajon = await cambiarEstadoCajon(req.params.id, estado);
    return res.json({ ok: true, data: cajon });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok: false,
      mensaje: err.message,
    });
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
    return res.status(err.codigoHttp ?? 500).json({
      ok: false,
      mensaje: err.message,
    });
  }
});

export default router;
