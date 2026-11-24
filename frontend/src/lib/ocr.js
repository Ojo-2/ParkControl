/**
 * Lectura de placa a partir de una imagen.
 *
 * Punto de integración: cuando exista el servicio de OCR en el backend,
 * sustituir el cuerpo por:
 *
 *   const datos = new FormData();
 *   datos.append('imagen', archivo);
 *   const respuesta = await fetch(`${API_BASE}/estancias/ocr`, { method: 'POST', body: datos });
 *   const { placa } = await respuesta.json();
 *   return { placa, confianza: 0.99 };
 *
 * Mientras tanto la lectura se simula en el cliente para que el flujo completo
 * (cargar imagen → placa → registrar entrada) sea demostrable.
 */
const PLACAS_DEMO = ['ABC123', 'DEF456', 'GHI321', 'JKL654', 'MNO987'];
const PATRON_PLACA = /([A-Z0-9]{3,10})/i;
const RETARDO_SIMULADO_MS = 700;

export async function leerPlacaDesdeImagen(archivo) {
  await new Promise((resolver) => setTimeout(resolver, RETARDO_SIMULADO_MS));

  const nombres = [archivo?.name ?? ''];
  for (const nombre of nombres) {
    const coincidencia = nombre.match(PATRON_PLACA)?.[1];
    if (coincidencia) {
      return { placa: coincidencia.toUpperCase(), confianza: 0.94 };
    }
  }

  const semilla = [...(archivo?.name ?? 'placa')].reduce(
    (total, caracter) => total + caracter.charCodeAt(0),
    0,
  );

  return { placa: PLACAS_DEMO[semilla % PLACAS_DEMO.length], confianza: 0.88 };
}
