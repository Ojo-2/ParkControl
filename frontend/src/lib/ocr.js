/**
 * ocr.js
 * Lectura de placa mediante Plate Recognizer (Cloud ALPR).
 *
 * Envía la imagen a POST /api/estancias/ocr — el backend reenvía a
 * Plate Recognizer. Si el servicio no está disponible el error se
 * propaga: el usuario debe capturar la placa manualmente.
 *
 * Resultado normalizado:
 *   {
 *     placa:        string,     — placa en mayúsculas sin guiones
 *     confianza:    number,     — 0-100
 *     tipoVehiculo: string|null — 'AUTOMOVIL' | 'SUV' | 'MOTOCICLETA' | null
 *     candidatos:   Array       — placas alternativas del mismo resultado
 *   }
 */

import { escanearPlacaOCR } from '../services/api.js';

/**
 * Lee la placa de una imagen enviándola al backend OCR (Plate Recognizer).
 *
 * @param {File} archivo
 * @returns {Promise<{
 *   placa: string,
 *   confianza: number,
 *   tipoVehiculo: string|null,
 *   candidatos: Array
 * }>}
 * @throws {Error} Si el backend o el servicio OCR no están disponibles.
 */
export async function leerPlacaDesdeImagen(archivo) {
  const r = await escanearPlacaOCR(archivo);

  return {
    placa:        r.placa,
    confianza:    r.confianza,
    tipoVehiculo: r.tipoVehiculo ?? null,
    candidatos:   r.candidatos  ?? [],
  };
}
