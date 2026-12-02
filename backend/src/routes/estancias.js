/**
 * estancias.js
 * Router Express para las operaciones de entrada, salida, cobro y OCR.
 *
 * El endpoint POST /ocr delega en Plate Recognizer (Cloud ALPR).
 * Tesseract.js permanece instalado como motor de respaldo opcional.
 */

import { Router } from 'express';
import multer from 'multer';
import {
  registrarEntrada,
  consultarSalida,
  registrarPago,
} from '../data/almacenamiento.js';

const router = Router();

// ---------------------------------------------------------------------------
// Plate Recognizer — configuración
// ---------------------------------------------------------------------------
const PLATE_RECOGNIZER_URL   = 'https://api.platerecognizer.com/v1/plate-reader/';
const PLATE_RECOGNIZER_TOKEN = '70eaa788528d2edee6440b46035aa69151f27839';

// ---------------------------------------------------------------------------
// Multer — memoria, sin escritura a disco, límite 10 MB
// ---------------------------------------------------------------------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    /^image\/(jpeg|png|webp|gif|bmp|tiff)$/.test(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Solo se aceptan imágenes JPG, PNG o WEBP.'));
  },
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Normaliza el texto de la placa: solo A-Z y 0-9, sin espacios ni guiones.
 * Plate Recognizer ya devuelve la placa sin espacios pero puede tener
 * guiones dependiendo del país.
 */
function normalizarPlaca(texto) {
  return String(texto ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Escoge el mejor resultado del array `results` de Plate Recognizer:
 * el que tenga mayor `score` de placa.
 */
function mejorResultado(results = []) {
  if (!results.length) return null;
  return results.reduce(
    (mejor, actual) => (actual.score ?? 0) > (mejor.score ?? 0) ? actual : mejor,
    results[0],
  );
}

// ---------------------------------------------------------------------------
// POST /api/estancias/ocr
//
// Recibe: multipart/form-data, campo "imagen" (JPG / PNG / WEBP, ≤ 10 MB).
// Envía:  la imagen a Plate Recognizer Cloud API y retorna la placa
//         normalizada junto con la confianza y el tipo de vehículo detectado.
//
// Respuesta exitosa:
//   { ok: true, placa, confianza, tipoVehiculo, region, candidatos }
//
// Respuesta sin placa detectada (HTTP 422):
//   { ok: false, mensaje }
//
// Respuesta con error de API (HTTP 502):
//   { ok: false, mensaje }
// ---------------------------------------------------------------------------
router.post('/ocr', upload.single('imagen'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      ok:      false,
      mensaje: 'Se requiere una imagen en el campo "imagen" (multipart/form-data).',
    });
  }

  try {
    // Construir el FormData para Plate Recognizer
    // Node 18+ tiene FormData nativo; multer ya nos da el buffer en memoria
    const form = new FormData();
    form.append(
      'upload',
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname ?? 'placa.jpg',
    );
    // Región de México para mejorar la precisión en placas mexicanas
    form.append('regions', 'mx');

    // Llamada a Plate Recognizer
    const respuesta = await fetch(PLATE_RECOGNIZER_URL, {
      method:  'POST',
      headers: { Authorization: `Token ${PLATE_RECOGNIZER_TOKEN}` },
      body:    form,
    });

    // Error HTTP de la API externa (ej. 401 token inválido, 429 límite)
    if (!respuesta.ok) {
      const cuerpo = await respuesta.text().catch(() => '');
      console.error('[OCR] Plate Recognizer respondió', respuesta.status, cuerpo);
      return res.status(502).json({
        ok:      false,
        mensaje: `Error al contactar el servicio OCR (HTTP ${respuesta.status}). Ingresa la placa manualmente.`,
        detalle: cuerpo.slice(0, 300),
      });
    }

    const datos = await respuesta.json();
    const mejor = mejorResultado(datos.results);

    // Sin resultados → invitar a captura manual
    if (!mejor || !mejor.plate) {
      return res.status(422).json({
        ok:      false,
        mensaje: 'No se detectó ninguna placa en la imagen. Intenta desde un ángulo más frontal o ingresa la placa manualmente.',
      });
    }

    const placa      = normalizarPlaca(mejor.plate);
    const confianza  = Math.round((mejor.score ?? 0) * 100 * 100) / 100; // porcentaje con 2 decimales

    // Placa demasiado corta → probablemente ruido de imagen
    if (placa.length < 4) {
      return res.status(422).json({
        ok:      false,
        mensaje: `Placa detectada ("${placa}") demasiado corta para ser válida. Intenta con mejor iluminación o ingresa la placa manualmente.`,
      });
    }

    // Tipo de vehículo (Plate Recognizer devuelve "Sedan", "SUV", "Motorcycle", etc.)
    const tipoVehiculoRaw = mejor.vehicle?.type ?? null;

    // Mapeo al dominio de ParkControl
    const mapaVehiculo = {
      motorcycle: 'MOTOCICLETA',
      motorbike:  'MOTOCICLETA',
      moped:      'MOTOCICLETA',
      suv:        'SUV',
      pickup:     'SUV',
      van:        'SUV',
      truck:      'SUV',
      bus:        'SUV',
    };
    const tipoVehiculo = tipoVehiculoRaw
      ? (mapaVehiculo[tipoVehiculoRaw.toLowerCase()] ?? 'AUTOMOVIL')
      : null;

    // Candidatos alternativos (para mostrar al cajero si desea revisar)
    const candidatos = (mejor.candidates ?? [])
      .map((c) => ({ placa: normalizarPlaca(c.plate), confianza: Math.round((c.score ?? 0) * 100 * 100) / 100 }))
      .filter((c) => c.placa.length >= 4);

    return res.json({
      ok:          true,
      placa,
      confianza,
      tipoVehiculo,
      region:      mejor.region?.code ?? null,
      candidatos,
    });
  } catch (err) {
    console.error('[OCR error]', err.message);
    return res.status(500).json({
      ok:      false,
      mensaje: `Error interno al procesar la imagen: ${err.message}`,
    });
  }
});

// ---------------------------------------------------------------------------
// POST /api/estancias/entrada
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
    return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
  }
});

// ---------------------------------------------------------------------------
// GET /api/estancias/salida/:placa
// ---------------------------------------------------------------------------
router.get('/salida/:placa', async (req, res) => {
  try {
    const resultado = await consultarSalida(req.params.placa, req.query.descuentoId);
    return res.json({ ok: true, data: resultado });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
  }
});

// ---------------------------------------------------------------------------
// POST /api/estancias/pago
// ---------------------------------------------------------------------------
router.post('/pago', async (req, res) => {
  const { estanciaId, metodoPago, requiereFactura, datosFiscales, descuentoId } = req.body;

  if (!estanciaId) {
    return res.status(400).json({ ok: false, mensaje: 'El campo estanciaId es requerido' });
  }

  try {
    const pago = await registrarPago({ estanciaId, metodoPago, requiereFactura, datosFiscales, descuentoId });
    return res.status(201).json({ ok: true, data: pago });
  } catch (err) {
    return res.status(err.codigoHttp ?? 500).json({ ok: false, mensaje: err.message });
  }
});

export default router;
