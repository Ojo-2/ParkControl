/**
 * autenticacion.js
 * Router Express para el inicio de sesión del personal de caja.
 *
 * NOTA DE ALCANCE: esta entrega valida credenciales contra el almacén JSON y
 * devuelve el rol, pero no emite token firmado: el control de acceso por rol
 * se aplica en la interfaz (menú y guardia de vistas). Antes de producción la
 * sesión debe viajar en un token y las rutas de administrador deben exigirlo
 * en el servidor.
 */

import { Router } from 'express';
import { autenticar } from '../data/almacenamiento.js';

const router = Router();

// ---------------------------------------------------------------------------
// POST /api/autenticacion/sesion
// Valida usuario y contraseña. Mismo mensaje para cualquier fallo.
// Body: { usuario, contrasena }
// ---------------------------------------------------------------------------
router.post('/sesion', async (req, res) => {
  const { usuario, contrasena } = req.body ?? {};

  if (!usuario || !contrasena) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campos requeridos: usuario, contrasena',
    });
  }

  try {
    const encontrado = await autenticar({ usuario, contrasena });

    return res.json({
      ok: true,
      data: {
        usuario: encontrado,
        iniciadaEn: new Date().toISOString(),
      },
    });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok: false,
      mensaje: err.message,
    });
  }
});

export default router;
