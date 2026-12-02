import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Smartphone } from 'lucide-react';
import Button from './Button.jsx';

/**
 * TarjetaTotp — configura el authenticator (Microsoft / Google) de una
 * cuenta recién creada.
 *
 * Muestra el QR escaneable de la URI otpauth://, la clave secreta en texto
 * con botón de copiar (para captura manual) y pide confirmación de que ya
 * quedó registrada antes de continuar.
 *
 * Props:
 *   otpauthUri  — URI estándar devuelta por el backend al crear la cuenta.
 *   secretoTotp — Clave Base32 (captura manual).
 *   usuario     — Identificador de la cuenta (para las instrucciones).
 *   onConfirmado — Se llama al pulsar «Ya lo escaneé».
 */
export default function TarjetaTotp({ otpauthUri, secretoTotp, usuario, onConfirmado }) {
  const [qr, setQr] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let cancelado = false;
    if (!otpauthUri) return undefined;
    QRCode.toDataURL(otpauthUri, { margin: 1, width: 440 })
      .then((url) => { if (!cancelado) setQr(url); })
      .catch((err) => console.error('[TOTP] No se pudo generar el QR:', err));
    return () => { cancelado = true; };
  }, [otpauthUri]);

  async function copiarSecreto() {
    try {
      await navigator.clipboard.writeText(secretoTotp);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Navegadores sin Clipboard API: el texto sigue visible para copiar a mano.
    }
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
            : <div className="flex h-40 w-40 items-center justify-center text-[13px] text-ink-3">Generando QR…</div>}
        </div>

        <div className="w-full min-w-0">
          <p className="text-[13px] font-medium text-ink-2">
            ¿Sin cámara? Captura manual:
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-control border border-line-soft bg-surface px-2.5 py-2 font-mono text-[13px] tracking-wide text-ink">
              {secretoTotp}
            </code>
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
          </div>
          <p className="mt-2 text-xs leading-4 text-ink-3">
            Guarda esta clave en un lugar seguro: se muestra una sola vez y el
            servidor no puede recuperarla. La necesitarás si olvidas tu contraseña.
          </p>
        </div>
      </div>

      <Button
        variante="primary"
        tamano={44}
        className="mt-4 w-full"
        onClick={onConfirmado}
        disabled={!qr}
      >
        <Check size={16} aria-hidden="true" />
        Ya lo escaneé, continuar
      </Button>
    </div>
  );
}
