/**
 * ocr.js
 * Lectura de placa a partir de una imagen.
 *
 * Estrategia en dos capas:
 *   1. Intenta el endpoint real `POST /api/estancias/ocr` (Tesseract.js en el backend).
 *   2. Si falla (backend no disponible, error de red), cae al simulador local
 *      para que el flujo sea demostrable sin servidor OCR activo.
 */

import { escanearPlacaOCR } from '../services/api.js';

// Simulador de respaldo — mismo comportamiento que antes
const PLACAS_DEMO     = ['ABC123', 'DEF456', 'GHI321', 'JKL654', 'MNO987'];
const PATRON_PLACA    = /([A-Z0-9]{3,10})/i;
const RETARDO_SIM_MS  = 700;

async function simularOCR(archivo) {
  await new Promise((r) => setTimeout(r, RETARDO_SIM_MS));

  const coincidencia = archivo?.name?.match(PATRON_PLACA)?.[1];
  if (coincidencia) return { placa: coincidencia.toUpperCase(), confianza: 0.94, simulado: true };

  const semilla = [...(archivo?.name ?? 'placa')].reduce(
    (total, c) => total + c.charCodeAt(0), 0,
  );
  return { placa: PLACAS_DEMO[semilla % PLACAS_DEMO.length], confianza: 0.88, simulado: true };
}

/**
 * Envía la imagen al backend OCR real.
 * Si el backend no está disponible cae al simulador local y devuelve
 * el resultado con `simulado: true` para que la UI pueda advertirlo.
 *
 * @param {File} archivo
 * @returns {Promise<{ placa: string, confianza: number, simulado?: boolean }>}
 */
export async function leerPlacaDesdeImagen(archivo) {
  try {
    const resultado = await escanearPlacaOCR(archivo);
    return { placa: resultado.placa, confianza: resultado.confianza, simulado: false };
  } catch (errRed) {
    // Backend no disponible o imagen sin placa legible → simulador de respaldo
    console.warn('[OCR] Backend no disponible, usando simulador:', errRed?.message);
    return simularOCR(archivo);
  }
}
