import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, Check, Copy, Smartphone } from 'lucide-react';
import Button from './Button.jsx';
import { construirOtpauthUri } from '../../lib/totp.js';

/**
 * TarjetaTotp — configura el authenticator (Microsoft / Google) de una
 * cuenta recién creada.
 *
 * Muestra el QR escaneable de la URI otpauth://, la clave secreta en texto
 * con botón de copiar (para captura manual) y pide confirmación de que ya
 * quedó registrada antes de continuar.
 *
 * Si la respuesta del backend trae `secretoTotp` pero no `otpauthUri`, la
 * URI se construye aquí con el formato estándar. Si no hay material TOTP
 * o la generación del QR falla, se muestra un error visible en lugar de
 * dejar el espacio en blanco.
 *
 * Props:
 *   otpauthUri  — URI estándar devuelta por el backend al crear la cuenta.
 *   secretoTotp — Clave Base32 (captura manual).
 *   usuario     — Identificador de la cuenta (etiqueta del authenticator).
 *   onConfirmado — Se llama al pulsar «Ya lo escaneé».
 */
export default function TarjetaTotp({ otpauthUri, secretoTotp, usuario, onConfirmado }) {
  const [qr, setQr] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [errorQr, setErrorQr] = useState('');

  // URI definitiva: la del backend, o la construida desde el secreto.
  const uri = useMemo(
    () => otpauthUri ?? construirOtpauthUri(usuario, secretoTotp),
    [otpauthUri, usuario, secretoTotp],
  );

  useEffect(() => {
    let cancelado = false;
    if (!uri) return undefined;
    QRCode.toDataURL(uri, { margin: 1, width: 440 })
      .then((url) => {
        if (cancelado) return;
        setQr(url);
        setErrorQr('');
      })
      .catch((err) => {
        if (cancelado) return;
        console.error('[TOTP] No se pudo generar el QR:', err);
        setErrorQr('No se pudo generar el código QR. Captura la clave manualmente o reintenta.');
      });
    return () => { cancelado = true; };
  }, [uri]);

  async function copiarSecreto() {
    try {
      await navigator.clipboard.writeText(secretoTotp);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Navegadores sin Clipboard API: el texto sigue visible para copiar a mano.
    }
  }

  // Sin material TOTP: la respuesta del backend no lo incluyó (servidor
  // desactualizado o error). Error visible, nunca un modal en blanco.
  if (!uri) {
    return (
      <div className="rounded-control border border-busy-ink/40 bg-canvas p-3" role="alert">
        <div className="flex items-start gap-2">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-busy-ink" />
          <div>
            <p className="text-sm font-semibold text-ink">
              El servidor no devolvió la clave del authenticator.
            </p>
            <p className="mt-1 text-[13px] leading-5 text-ink-3">
              La cuenta se creó, pero no se puede configurar la verificación en
              dos pasos. Reinicia el backend de ParkControl (debe incluir el
              módulo TOTP) y crea la cuenta de nuevo, o cambia su contraseña
              desde Administración.
            </p>
          </div>
        </div>
        <Button tamano={44} className="mt-3 w-full" onClick={onConfirmado}>
          Continuar sin authenticator
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-control border border-line-soft bg-canvas p-3">
      <div className="flex items-center gap-2">
        <Smartphone size={16} aria-hidden="true" className="text-brand" />
        <p className="text-sm font-semibold text-ink">
          Configura tu authenticator
        </p>
      </div>
      <p className="mt-1 text-[13px] leading-5 text-ink-3">
        En Microsoft Authenticator (o Google Authenticator) toca{' '}
        <strong className="font-medium text-ink-2">Agregar cuenta → Otra cuenta</strong>{' '}
        y escanea este código. La cuenta aparecerá como{' '}
        <span className="font-mono text-ink-2">ParkControl:{usuario}</span>.
      </p>

      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-control border border-line bg-white p-2">
          {qr
            ? <img src={qr} alt={`Código QR para registrar la cuenta ${usuario} en el authenticator`} className="h-40 w-40" />
            : <div className="flex h-40 w-40 items-center justify-center px-3 text-center text-[13px] text-ink-3">Generando QR…</div>}
        </div>

        <div className="w-full min-w-0">
          <p className="text-[13px] font-medium text-ink-2">
            ¿Sin cámara? Captura manual:
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-control border border-line-soft bg-surface px-2.5 py-2 font-mono text-[13px] tracking-wide text-ink">
              {secretoTotp ?? '—'}
            </code>
            {secretoTotp && (
              <Button
                tamano={40}
                className="px-2.5"
                onClick={copiarSecreto}
                aria-label="Copiar clave secreta"
                title="Copiar clave secreta"
              >
                {copiado
                  ? <Check size={15} className="text-free-ink" aria-hidden="true" />
                  : <Copy size={15} aria-hidden="true" />}
                <span className="sr-only">{copiado ? 'Copiado' : 'Copiar'}</span>
              </Button>
            )}
          </div>
          <p className="mt-2 text-xs leading-4 text-ink-3">
            Guarda esta clave en un lugar seguro: se muestra una sola vez y el
            servidor no puede recuperarla. La necesitarás si olvidas tu contraseña.
          </p>
        </div>
      </div>

      {errorQr && (
        <div className="mt-3 flex items-start gap-2 rounded-control border border-busy-ink/40 bg-surface px-3 py-2" role="alert">
          <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-busy-ink" />
          <p className="text-[13px] leading-5 text-ink">{errorQr}</p>
        </div>
      )}

      <Button
        variante="primary"
        tamano={44}
        className="mt-4 w-full"
        onClick={onConfirmado}
        disabled={!qr && !errorQr}
      >
        <Check size={16} aria-hidden="true" />
        Ya lo escaneé, continuar
      </Button>
    </div>
  );
}
