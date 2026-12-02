import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, ScanLine, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import { leerPlacaDesdeImagen } from '../lib/ocr.js';

const TIPOS_ACEPTADOS     = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANO_MAXIMO_BYTES = 10 * 1024 * 1024;

const ETIQUETA_TIPO_VEHICULO = {
  AUTOMOVIL:   'Automóvil',
  SUV:         'SUV / Camioneta',
  MOTOCICLETA: 'Motocicleta',
};

/**
 * EscanerPlaca — dos modos de captura (RF-04 + Plate Recognizer):
 *
 *   1. CÁMARA TRASERA — <input capture="environment"> abre directamente la
 *      cámara trasera en tabletas y móviles sin WebRTC ni permisos extras.
 *
 *   2. GALERÍA / ARCHIVO — el usuario elige una foto guardada (útil en
 *      escritorio o cuando ya tiene la imagen).
 *
 * Flujo al capturar:
 *   imagen → POST /api/estancias/ocr
 *          → Plate Recognizer Cloud API
 *          → { placa, confianza, tipoVehiculo, candidatos }
 *          → onLeida(placa, tipoVehiculo?)
 *
 * Props:
 *   onLeida(placa, tipoVehiculo?) — callback al obtener un resultado
 *   deshabilitado                 — bloquea todos los controles
 */
export default function EscanerPlaca({ onLeida, deshabilitado = false }) {
  const inputCamaraRef  = useRef(null);
  const inputArchivoRef = useRef(null);
  const urlRef          = useRef(null);

  const [vista,       setVista]       = useState(null);
  const [leyendo,     setLeyendo]     = useState(false);
  const [error,       setError]       = useState('');
  const [anuncio,     setAnuncio]     = useState('');
  const [confianza,   setConfianza]   = useState(null);
  const [candidatos,  setCandidatos]  = useState([]);
  const [tipoSugeria, setTipoSugeria] = useState(null);

  useEffect(
    () => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); },
    [],
  );

  function liberarVista() {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; }
    setVista(null);
  }

  async function procesarArchivo(archivo) {
    if (!archivo) return;

    if (!TIPOS_ACEPTADOS.includes(archivo.type)) {
      setError('La imagen debe ser JPG, PNG o WEBP.'); return;
    }
    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      setError('La imagen no puede pesar más de 10 MB.'); return;
    }

    setError('');
    setAnuncio('');
    setConfianza(null);
    setCandidatos([]);
    setTipoSugeria(null);
    setLeyendo(true);
    liberarVista();

    const url = URL.createObjectURL(archivo);
    urlRef.current = url;
    setVista({ url, nombre: archivo.name });

    try {
      const resultado = await leerPlacaDesdeImagen(archivo);

      setConfianza(resultado.confianza);
      setCandidatos(resultado.candidatos ?? []);
      setTipoSugeria(resultado.tipoVehiculo ?? null);

      onLeida(resultado.placa, resultado.tipoVehiculo ?? undefined);

      const tipoLabel = resultado.tipoVehiculo
        ? ` · Tipo detectado: ${ETIQUETA_TIPO_VEHICULO[resultado.tipoVehiculo] ?? resultado.tipoVehiculo}`
        : '';
      setAnuncio(
        `Placa detectada: ${resultado.placa} (${resultado.confianza}% confianza)${tipoLabel}. Revísala antes de registrar.`,
      );
    } catch {
      setError('No se pudo leer la placa. Escríbela manualmente.');
    } finally {
      setLeyendo(false);
    }
  }

  function alSeleccionarArchivo(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    procesarArchivo(archivo);
  }

  function seleccionarCandidato(candidato) {
    onLeida(candidato.placa, undefined);
    setAnuncio(`Candidato seleccionado: ${candidato.placa}.`);
    setCandidatos([]);
  }

  function quitarImagen() {
    liberarVista();
    setError('');
    setAnuncio('Imagen descartada.');
    setConfianza(null);
    setCandidatos([]);
    setTipoSugeria(null);
  }

  // Badge de confianza por color
  function badgeConfianza(pct) {
    const color = pct >= 85
      ? 'bg-emerald-100 text-emerald-700'
      : pct >= 60
        ? 'bg-amber-100 text-amber-700'
        : 'bg-red-100 text-red-700';
    return (
      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${color}`} title="Confianza del OCR">
        {pct}%
      </span>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      {/* ── Fila de botones ── */}
      <div className="flex flex-wrap items-center gap-2">

        {/* Cámara trasera */}
        <Button
          tamano={44}
          onClick={() => inputCamaraRef.current?.click()}
          disabled={deshabilitado || leyendo}
          title="Abrir cámara trasera"
        >
          {leyendo
            ? <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
            : <Camera size={16} aria-hidden="true" />}
          {leyendo ? 'Leyendo placa…' : 'Cámara'}
        </Button>

        {/* Galería / archivo */}
        <Button
          tamano={44}
          onClick={() => inputArchivoRef.current?.click()}
          disabled={deshabilitado || leyendo}
          aria-describedby="escaner-ayuda"
          title="Seleccionar imagen del disco"
        >
          <ScanLine size={16} aria-hidden="true" />
          Imagen
        </Button>

        <span id="escaner-ayuda" className="text-xs text-ink-3">
          Cámara o foto.
        </span>

        {/* Vista previa + badges */}
        {vista && (
          <span className="flex items-center gap-2 rounded-control border border-line-soft bg-canvas py-1 pl-1 pr-1.5">
            <img
              src={vista.url}
              alt="Vista previa de la placa capturada"
              className="h-7 w-10 rounded-xs object-cover"
            />
            <span className="max-w-[120px] truncate text-xs text-ink-2">{vista.nombre}</span>

            {confianza !== null && badgeConfianza(confianza)}

            {tipoSugeria && (
              <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                {ETIQUETA_TIPO_VEHICULO[tipoSugeria] ?? tipoSugeria}
              </span>
            )}

            <Button
              variante="ghost"
              tamano={40}
              className="px-2"
              onClick={quitarImagen}
              aria-label="Quitar imagen"
            >
              <X size={14} aria-hidden="true" />
            </Button>
          </span>
        )}
      </div>

      {/* ── Candidatos alternativos ── */}
      {candidatos.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-3">¿Otra lectura?</span>
          {candidatos.slice(1, 4).map((c) => (
            <button
              key={c.placa}
              type="button"
              onClick={() => seleccionarCandidato(c)}
              className="flex items-center gap-1 rounded-control border border-line-soft bg-canvas px-2 py-0.5 text-xs text-ink-2 hover:bg-surface hover:border-brand transition-colors"
              title={`Usar ${c.placa} (${c.confianza}%)`}
            >
              <span className="font-mono font-medium">{c.placa}</span>
              <span className="text-ink-4">{c.confianza}%</span>
            </button>
          ))}
        </div>
      )}

      {/* Inputs ocultos */}
      <input
        ref={inputCamaraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={alSeleccionarArchivo}
      />
      <input
        ref={inputArchivoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={alSeleccionarArchivo}
      />

      {error && (
        <p role="alert" className="text-[13px] font-medium text-busy-ink">{error}</p>
      )}
      <p role="status" aria-live="polite" className="sr-only">{anuncio}</p>
    </div>
  );
}
