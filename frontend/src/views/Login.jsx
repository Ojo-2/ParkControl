import { useRef, useState } from 'react';
import { LogIn, RefreshCw } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { PasswordField, TextField } from '../components/ui/Campos.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { useSesion } from '../hooks/useSesion.js';

/**
 * Acceso del personal. El rol no se elige aquí: lo devuelve el servidor al
 * validar las credenciales. Tras entrar, la aplicación abre la vista inicial
 * del rol.
 *
 * El mensaje de error es el mismo para cuenta inexistente, contraseña
 * incorrecta y cuenta dada de baja: no enumera cuentas.
 */
export default function Login() {
  const { iniciarSesion } = useSesion();

  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [errorUsuario, setErrorUsuario] = useState('');
  const [errorContrasena, setErrorContrasena] = useState('');
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  const inputUsuario = useRef(null);
  const inputContrasena = useRef(null);

  async function entrar(evento) {
    evento.preventDefault();

    const faltaUsuario = !usuario.trim();
    const faltaContrasena = !contrasena;

    setErrorUsuario(faltaUsuario ? 'Ingresa tu usuario.' : '');
    setErrorContrasena(faltaContrasena ? 'Ingresa tu contraseña.' : '');

    if (faltaUsuario) {
      inputUsuario.current?.focus();
      return;
    }
    if (faltaContrasena) {
      inputContrasena.current?.focus();
      return;
    }

    setEnviando(true);
    setErrorGeneral('');

    try {
      await iniciarSesion({ usuario: usuario.trim(), contrasena });
    } catch (error) {
      setErrorGeneral(error.message);
      setContrasena('');
      requestAnimationFrame(() => inputContrasena.current?.focus());
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-svh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          <span className="text-lg font-bold tracking-[-0.01em] text-ink">ParkControl</span>
          <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-line" />
          <span className="truncate text-[13px] text-ink-3">Acceso del personal</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto w-full max-w-[448px] rounded-card border border-line bg-surface p-5 sm:p-6">
          <h1 className="text-xl font-bold tracking-[-0.01em] text-ink">Iniciar sesión</h1>
          <p className="mt-1 text-[13px] leading-5 text-ink-3">
            La cuenta define el acceso: Caja para el rol Cajero; reportes, tarifas y
            administración para el rol Administrador.
          </p>

          <form onSubmit={entrar} noValidate className="mt-5">
            <TextField
              id="usuario"
              etiqueta="Usuario"
              inputRef={inputUsuario}
              value={usuario}
              onChange={(evento) => {
                setUsuario(evento.target.value);
                if (errorUsuario) setErrorUsuario('');
                if (errorGeneral) setErrorGeneral('');
              }}
              onBlur={() => setErrorUsuario(usuario.trim() ? '' : 'Ingresa tu usuario.')}
              error={errorUsuario}
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              spellCheck={false}
              maxLength={20}
              placeholder="Ej. cajero"
            />

            <PasswordField
              id="contrasena"
              etiqueta="Contraseña"
              className="mt-4"
              inputRef={inputContrasena}
              value={contrasena}
              onChange={(evento) => {
                setContrasena(evento.target.value);
                if (errorContrasena) setErrorContrasena('');
                if (errorGeneral) setErrorGeneral('');
              }}
              error={errorContrasena}
              autoComplete="current-password"
              maxLength={64}
            />

            {errorGeneral && (
              <Aviso id="sesion-error" className="mt-4">
                {errorGeneral}
              </Aviso>
            )}

            <Button
              type="submit"
              variante="primary"
              tamano={52}
              className="mt-5 w-full"
              disabled={enviando}
              aria-busy={enviando}
            >
              {enviando ? (
                <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <LogIn size={16} aria-hidden="true" />
              )}
              {enviando ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>

          <details className="mt-5 border-t border-line-soft pt-3">
            <summary className="cursor-pointer text-xs font-medium text-ink-3">
              Accesos de demostración
            </summary>
            <dl className="mt-2 grid gap-1 font-mono text-xs tabular-nums text-ink-3">
              <div className="flex justify-between gap-3">
                <dt>Cajero</dt>
                <dd>cajero / caja1234</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Administrador</dt>
                <dd>admin / admin1234</dd>
              </div>
            </dl>
          </details>
        </div>
      </main>
    </div>
  );
}
