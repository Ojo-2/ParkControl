/**
 * usuarios.js
 * Router Express para las cuentas de acceso del personal (Rol: Administrador).
 *
 * La contraseña nunca se devuelve en las respuestas.
 */

import { Router } from 'express';
import {
  obtenerUsuarios,
  crearUsuario,
  actualizarUsuario,
} from '../data/almacenamiento.js';
import { construirUriTotp } from '../core/totp.js';

const router = Router();

function responderError(res, err) {
  return res.status(err.codigoHttp ?? 500).json({
    ok: false,
    mensaje: err.message,
  });
}

/** Garantiza que la respuesta de creación siempre lleve `otpauthUri`:
 *  si el almacén no la construyó, la arma aquí desde el secreto. */
function conUriTotp(nuevo) {
  if (!nuevo) return nuevo;
  return {
    ...nuevo,
    secretoTotp: nuevo.secretoTotp ?? undefined,
    otpauthUri:
      nuevo.otpauthUri
      ?? (nuevo.secretoTotp ? construirUriTotp(nuevo.usuario, nuevo.secretoTotp) : undefined),
  };
}

// ---------------------------------------------------------------------------
// GET /api/usuarios
// Lista de cuentas con su rol y estado.
// ---------------------------------------------------------------------------
router.get('/', async (_req, res) => {
  try {
    const usuarios = await obtenerUsuarios();
    return res.json({ ok: true, data: usuarios });
  } catch (err) {
    return responderError(res, err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/usuarios
// Body: { nombre, usuario, contrasena, rol }
// ---------------------------------------------------------------------------
router.post('/', async (req, res) => {
  const { nombre, usuario, contrasena, rol } = req.body ?? {};

  if (!nombre || !usuario || !contrasena || !rol) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campos requeridos: nombre, usuario, contrasena, rol',
    });
  }

  try {
    const nuevo = await crearUsuario({ nombre, usuario, contrasena, rol });
    return res.status(201).json({ ok: true, data: conUriTotp(nuevo) });
  } catch (err) {
    return responderError(res, err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /api/usuarios/:id
// Body: { nombre?, rol?, contrasena?, activo?, solicitanteId? }
// `solicitanteId` es la cuenta que opera la sesión, para impedir que se dé de
// baja a sí misma.
// ---------------------------------------------------------------------------
router.patch('/:id', async (req, res) => {
  const { solicitanteId, ...cambios } = req.body ?? {};

  try {
    const actualizado = await actualizarUsuario(req.params.id, cambios, solicitanteId ?? null);
    return res.json({ ok: true, data: actualizado });
  } catch (err) {
    return responderError(res, err);
  }
});

export default router;
