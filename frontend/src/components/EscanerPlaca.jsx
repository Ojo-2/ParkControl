import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronDown, RefreshCw, ScanLine, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import { leerPlacaDesdeImagen } from '../lib/ocr.js';
import { PLACAS_DEMO_OCR } from '../lib/dominio.js';

const TIPOS_ACEPTADOS    = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANO_MAXIMO_BYTES = 10 * 1024 * 1024; // 10 MB — mismo límite que el backend

/**
 * EscanerPlaca — tres modos de captura (RF-04):
 *
 *   1. CÁMARA TRASERA (tabletas/móviles)
 *      Un <input capture="environment"> activa directamente la cámara
 *      trasera del dispositivo sin necesidad de WebRTC.
 *
 *   2. GALERÍA / ARCHIVO
 *      El usuario elige una imagen guardada. Útil en escritorio.
 *
 *   3. CATÁLOGO DEMO
 *      Selección rápida de una placa predefinida para demostración
 *      sin necesidad de tener cámara ni imagen.
 *
 * Flujo al capturar:
 *   imagen → POST /api/estancias/ocr (Tesseract.js en el backend)
 *          → si falla → simulador local
 *          → onLeida(placa, tipoVehiculo?)
 *
 * Props:
 *   onLeida(placa, tipoVehiculo?) — callback al obtener un resultado
 *   deshabilitado                 — bloquea todos los controles
 */
export default function EscanerPlaca({ onLeida, deshabilitado = false }) {
  const inputCamaraRef  = useRef(null); // capture="environment"
  const inputArchivoRef = useRef(null); // sin capture
  const urlRef          = useRef(null);

  const [vista,    setVista]   = useState(null);  // { url, nombre }
  const [leyendo,  setLeyendo] = useState(false);
  const [error,    setError]   = useState('');
  const [anuncio,  setAnuncio] = useState('');
  const [confianza,setConfianza] = useState(null); // 0-100
  const [simulado, setSimulado]  = useState(false);
  const [abierto,  setAbierto]   = useState(false); // dropdown demo

  // Limpiar la URL de objeto al desmontar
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

    setError(''); setAnuncio(''); setConfianza(null); setSimulado(false);
    setLeyendo(true); liberarVista();

    const url = URL.createObjectURL(archivo);
    urlRef.current = url;
    setVista({ url, nombre: archivo.name });

    try {
      const resultado = await leerPlacaDesdeImagen(archivo);
      setConfianza(Math.round(resultado.confianza));
      setSimulado(resultado.simulado ?? false);
      onLeida(resultado.placa, undefined);
      setAnuncio(
        resultado.simulado
          ? `Placa simulada: ${resultado.placa}. El backend OCR no estaba disponible.`
          : `Placa leída: ${resultado.placa} (confianza ${Math.round(resultado.confianza)}%). Revísala antes de registrar.`,
      );
    } catch {
      setError('No se pudo leer la placa. Escríbela manualmente.');
    } finally {
      setLeyendo(false);
    }
  }

  function alSeleccionarArchivo(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = ''; // permitir reseleccionar el mismo archivo
    procesarArchivo(archivo);
  }

  function seleccionarDemo(item) {
    onLeida(item.placa, item.tipoVehiculo);
    setAnuncio(`Placa demo: ${item.placa} (${item.tipoVehiculo}).`);
    setConfianza(null); setSimulado(true); setAbierto(false); setError('');
  }

  function quitarImagen() {
    liberarVista(); setError(''); setAnuncio('Imagen descartada.'); setConfianza(null);
  }

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-2">

        {/* ── Botón Cámara trasera (mobile/tablet) ── */}
        <Button
          tamano={44}
          onClick={() => inputCamaraRef.current?.click()}
          disabled={deshabilitado || leyendo}
          title="Abrir cámara trasera del dispositivo"
        >
          {leyendo
            ? <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
            : <Camera size={16} aria-hidden="true" />}
          {leyendo ? 'Leyendo placa…' : 'Cámara'}
        </Button>

        {/* ── Botón Galería / archivo ── */}
        <Button
          tamano={44}
          onClick={() => inputArchivoRef.current?.click()}
          disabled={deshabilitado || leyendo}
          aria-describedby="escaner-ayuda"
          title="Seleccionar imagen de la galería o del disco"
        >
          <ScanLine size={16} aria-hidden="true" />
          Imagen
        </Button>

        {/* ── Desplegable catálogo demo ── */}
        <div className="relative">
          <Button
            tamano={44}
            onClick={() => setAbierto((v) => !v)}
            disabled={deshabilitado || leyendo}
            aria-haspopup="listbox"
            aria-expanded={abierto}
            aria-label="Seleccionar placa demo del catálogo OCR"
            title="Catálogo de placas de demostración"
          >
            <ScanLine size={15} aria-hidden="true" />
            Demo
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={abierto ? 'rotate-180 transition-transform' : 'transition-transform'}
            />
          </Button>

          {abierto && (
            <ul
              role="listbox"
              aria-label="Catálogo de placas demo"
              className="absolute left-0 top-full z-20 mt-1 min-w-[220px] rounded-card border border-line bg-surface py-1 shadow-md"
            >
              {PLACAS_DEMO_OCR.map((item) => (
                <li key={item.placa}>
                  <button
                    type="button"
                    role="option"
                    className="flex w-full items-baseline gap-3 px-3 py-2 text-left text-sm hover:bg-canvas"
                    onClick={() => seleccionarDemo(item)}
                  >
                    <span className="font-mono font-semibold text-ink">{item.placa}</span>
                    <span className="truncate text-xs text-ink-3">{item.descripcion}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <span id="escaner-ayuda" className="text-xs text-ink-3">
          Cámara, foto o placa demo.
        </span>

        {/* Vista previa de la imagen capturada */}
        {vista && (
          <span className="flex items-center gap-2 rounded-control border border-line-soft bg-canvas py-1 pl-1 pr-1.5">
            <img
              src={vista.url}
              alt="Vista previa de la placa"
              className="h-7 w-10 rounded-xs object-cover"
            />
            <span className="max-w-[132px] truncate text-xs text-ink-2">{vista.nombre}</span>
            {confianza !== null && !simulado && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  confianza >= 80 ? 'bg-emerald-100 text-emerald-700'
                  : confianza >= 50 ? 'bg-amber-100 text-amber-700'
                  : 'bg-red-100 text-red-700'
                }`}
                title="Confianza del OCR"
              >
                {confianza}%
              </span>
            )}
            {simulado && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                simulado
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

      {/* Input cámara trasera — capture="environment" */}
      <input
        ref={inputCamaraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={alSeleccionarArchivo}
      />
      {/* Input galería / disco — sin capture */}
      <input
        ref={inputArchivoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={alSeleccionarArchivo}
      />

      {error && (
        <p role="alert" className="mt-1.5 text-[13px] font-medium text-busy-ink">
          {error}
        </p>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </div>
  );
}
