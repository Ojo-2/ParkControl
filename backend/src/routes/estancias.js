/**
 * estancias.js
 * Router Express para las operaciones de entrada, salida, cobro y OCR.
 */

import { Router } from 'express';
import multer from 'multer';
import { createWorker } from 'tesseract.js';
import {
  registrarEntrada,
  consultarSalida,
  registrarPago,
} from '../data/almacenamiento.js';

const router = Router();

// ---------------------------------------------------------------------------
// Multer — almacenamiento en memoria (sin escritura a disco)
// Límite: 10 MB, solo imágenes
// ---------------------------------------------------------------------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (/^image\/(jpeg|png|webp|gif|bmp|tiff)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Solo se aceptan imágenes JPG, PNG o WEBP.'));
    }
  },
});

// ---------------------------------------------------------------------------
// Helpers OCR
// ---------------------------------------------------------------------------

/**
 * Expresión regular para extraer una placa mexicana del texto OCR.
 * Acepta los formatos:
 *   - Moderno 3+3 : ABC-123 / ABC123
 *   - Viejo  3+2+2: ABC-12-34 / ABC1234
 *   - Moto   3+4  : ABC-1234
 * Captura entre 5 y 10 caracteres alfanuméricos y guiones.
 */
const REGEX_PLACA = /\b([A-Z]{2,4}[-\s]?[0-9A-Z]{2,4}[-\s]?[0-9A-Z]{0,4})\b/i;

/**
 * Limpia el texto extraído y retorna la placa normalizada o null.
 */
function extraerPlaca(textoOcr) {
  // Eliminar todo lo que no sea alfanumérico o guion y pasar a mayúsculas
  const limpio = textoOcr
    .replace(/[^A-Z0-9\s\-]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  const coincidencia = limpio.match(REGEX_PLACA);
  if (!coincidencia) return null;

  // Eliminar guiones y espacios internos para normalizar
  return coincidencia[1].replace(/[-\s]/g, '').toUpperCase();
}

// ---------------------------------------------------------------------------
// POST /api/estancias/ocr
// Recibe multipart/form-data con campo "imagen".
// Devuelve { ok, placa, confianza } o error descriptivo.
// ---------------------------------------------------------------------------
router.post('/ocr', upload.single('imagen'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      ok:     false,
      mensaje: 'Se requiere una imagen en el campo "imagen" (multipart/form-data).',
    });
  }

  let worker;
  try {
    // Inicializar Tesseract con idioma español e inglés
    // `spa+eng` cubre placas con letras y números mixtos
    worker = await createWorker(['spa', 'eng'], 1, {
      // Suprimir logs en producción
      logger: () => {},
    });

    // Configurar Tesseract para modo página automático (PSM 3)
    // y solo reconocer caracteres alfanuméricos y guiones
    await worker.setParameters({
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',
      tessedit_pageseg_mode: '3',
    });

    // Ejecutar OCR sobre el buffer de memoria
    const { data } = await worker.recognize(req.file.buffer);
    const textoOcr  = data.text ?? '';
    const confianza = data.confidence ?? 0;

    const placa = extraerPlaca(textoOcr);

    if (!placa || placa.length < 4) {
      return res.status(422).json({
        ok:      false,
        mensaje: 'No se detectó una placa legible en la imagen. Ingresa la placa manualmente.',
        textoBruto: textoOcr.trim().slice(0, 200),
      });
    }

    return res.json({
      ok:       true,
      placa,
      confianza: Math.round(confianza * 100) / 100,
      textoBruto: textoOcr.trim().slice(0, 200),
    });
  } catch (err) {
    console.error('[OCR error]', err.message);
    return res.status(500).json({
      ok:      false,
      mensaje: `Error al procesar la imagen: ${err.message}`,
    });
  } finally {
    // Liberar el worker siempre, incluso si hubo error
    if (worker) {
      try { await worker.terminate(); } catch { /* ignorar */ }
    }
  }
});

// ---------------------------------------------------------------------------
// POST /api/estancias/entrada
// Registra la entrada de un vehículo al estacionamiento.
// Body: { placa, tipoVehiculo, cajonId }
// ---------------------------------------------------------------------------
router.post('/entrada', async (req, res) => {
  const { placa, tipoVehiculo, cajonId, fechaEntradaOverride } = req.body;

  if (!placa || !tipoVehiculo || !cajonId) {
    return res.status(400).json({
      ok:      false,
      mensaje: 'Campos requeridos: placa, tipoVehiculo, cajonId',
    });
  }

  try {
    const estancia = await registrarEntrada({ placa, tipoVehiculo, cajonId, fechaEntradaOverride });
    return res.status(201).json({ ok: true, data: estancia });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok:      false,
      mensaje: err.message,
    });
  }
});

// ---------------------------------------------------------------------------
// GET /api/estancias/salida/:placa
// Cotiza el cobro de salida sin finalizar la estancia.
// Query param opcional: ?descuentoId=DESC-xxx
// ---------------------------------------------------------------------------
router.get('/salida/:placa', async (req, res) => {
  try {
    const resultado = await consultarSalida(req.params.placa, req.query.descuentoId);
    return res.json({ ok: true, data: resultado });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok:      false,
      mensaje: err.message,
    });
  }
});

// ---------------------------------------------------------------------------
// POST /api/estancias/pago
// Registra el pago, cierra la estancia y libera el cajón.
// Body: { estanciaId, metodoPago, requiereFactura, datosFiscales?, descuentoId? }
// ---------------------------------------------------------------------------
router.post('/pago', async (req, res) => {
  const { estanciaId, metodoPago, requiereFactura, datosFiscales, descuentoId } = req.body;

  if (!estanciaId) {
    return res.status(400).json({
      ok:      false,
      mensaje: 'El campo estanciaId es requerido',
    });
  }

  try {
    const pago = await registrarPago({ estanciaId, metodoPago, requiereFactura, datosFiscales, descuentoId });
    return res.status(201).json({ ok: true, data: pago });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({
      ok:      false,
      mensaje: err.message,
    });
  }
});

export default router;
