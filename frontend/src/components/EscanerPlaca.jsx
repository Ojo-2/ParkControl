import { useEffect, useRef, useState } from 'react';
import { RefreshCw, ScanLine, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import { leerPlacaDesdeImagen } from '../lib/ocr.js';

const TIPOS_ACEPTADOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANO_MAXIMO_BYTES = 8 * 1024 * 1024;

/**
 * Carga de una foto de la placa y lectura simulada del texto.
 * La imagen se previsualiza y se puede quitar antes de registrar la entrada.
 */
export default function EscanerPlaca({ onLeida, deshabilitado = false }) {
  const inputRef = useRef(null);
  const urlRef = useRef(null);
  const [vista, setVista] = useState(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState('');
  const [anuncio, setAnuncio] = useState('');

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  function liberarVista() {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setVista(null);
  }

  async function manejarArchivo(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;

    if (!TIPOS_ACEPTADOS.includes(archivo.type)) {
      setError('La imagen debe ser JPG, PNG o WEBP.');
      return;
    }
    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      setError('La imagen no puede pesar más de 8 MB.');
      return;
    }

    setError('');
    setAnuncio('');
    setLeyendo(true);
    liberarVista();

    const url = URL.createObjectURL(archivo);
    urlRef.current = url;
    setVista({ url, nombre: archivo.name });

    try {
      const { placa } = await leerPlacaDesdeImagen(archivo);
      onLeida(placa);
      setAnuncio(`Placa leída: ${placa}. Revísala antes de registrar la entrada.`);
    } catch {
      setError('No se pudo leer la placa. Escríbela manualmente.');
    } finally {
      setLeyendo(false);
    }
  }

  function quitarImagen() {
    liberarVista();
    setError('');
    setAnuncio('Imagen descartada.');
    inputRef.current?.focus();
  }

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          tamano={44}
          onClick={() => inputRef.current?.click()}
          disabled={deshabilitado || leyendo}
          aria-describedby="escaner-ayuda"
        >
          {leyendo ? (
            <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <ScanLine size={16} aria-hidden="true" />
          )}
          {leyendo ? 'Leyendo placa…' : 'Escanear placa'}
        </Button>

        <span id="escaner-ayuda" className="text-xs text-ink-3">
          Foto de la placa en JPG, PNG o WEBP.
        </span>

        {vista && (
          <span className="flex items-center gap-2 rounded-control border border-line-soft bg-canvas py-1 pl-1 pr-1.5">
            <img
              src={vista.url}
              alt="Vista previa de la imagen cargada para leer la placa"
              className="h-7 w-10 rounded-xs object-cover"
            />
            <span className="max-w-[132px] truncate text-xs text-ink-2">{vista.nombre}</span>
            <Button
              variante="ghost"
              tamano={40}
              className="px-2"
              onClick={quitarImagen}
              aria-label="Quitar la imagen de la placa"
            >
              <X size={14} aria-hidden="true" />
            </Button>
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={manejarArchivo}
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
