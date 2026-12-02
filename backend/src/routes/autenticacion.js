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
import {
  autenticar,
  verificarEstadoInicial,
  registrarAdminInicial,
  recuperarContrasenaTotp,
} from '../data/almacenamiento.js';
import { construirUriTotp } from '../core/totp.js';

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

const router = Router();

// ---------------------------------------------------------------------------
// GET /api/autenticacion/estado-inicial
// Consulta pública: informa si es necesario registrar el primer administrador.
// No requiere sesión; es el primer endpoint que llama el frontend al arrancar.
// ---------------------------------------------------------------------------
router.get('/estado-inicial', async (_req, res) => {
  try {
    const estado = await verificarEstadoInicial();
    return res.json({ ok: true, data: estado });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
  }
});

// ---------------------------------------------------------------------------
// POST /api/autenticacion/registro-inicial
// Crea el primer administrador del sistema. Se auto-bloquea en el servidor
// en cuanto ya existe uno, independientemente del estado del cliente.
// Body: { nombre, usuario, contrasena }
// ---------------------------------------------------------------------------
router.post('/registro-inicial', async (req, res) => {
  const { nombre, usuario, contrasena } = req.body ?? {};

  if (!nombre || !usuario || !contrasena) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campos requeridos: nombre, usuario, contrasena',
    });
  }

  try {
    const nuevo = await registrarAdminInicial({ nombre, usuario, contrasena });
    return res.status(201).json({ ok: true, data: conUriTotp(nuevo) });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
  }
});

// ---------------------------------------------------------------------------
// POST /api/autenticacion/recuperar-totp
// Recuperación de contraseña con el código del authenticator (RNF-08).
// Body: { usuario, codigoTotp, nuevaContrasena }
// ---------------------------------------------------------------------------
router.post('/recuperar-totp', async (req, res) => {
  const { usuario, codigoTotp, nuevaContrasena } = req.body ?? {};

  if (!usuario || !codigoTotp || !nuevaContrasena) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Campos requeridos: usuario, codigoTotp, nuevaContrasena',
    });
  }

  try {
    const actualizado = await recuperarContrasenaTotp({ usuario, codigoTotp, nuevaContrasena });
    return res.json({ ok: true, data: actualizado });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
  }
});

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
