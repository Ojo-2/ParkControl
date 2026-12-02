import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LogIn, RefreshCw, Settings2 } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { PasswordField, TextField } from '../components/ui/Campos.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import { useSesion } from '../hooks/useSesion.js';
import { getEstadoInicial, registrarAdminInicial } from '../services/api.js';
import { imprimirCredenciales } from '../lib/imprimirCredenciales.js';

// ---------------------------------------------------------------------------
// Pantalla compartida de acceso: Header idéntico en ambos modos
// ---------------------------------------------------------------------------
function Header({ subtitulo }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        <span className="text-lg font-bold tracking-[-0.01em] text-ink">ParkControl</span>
        <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-line" />
        <span className="truncate text-[13px] text-ink-3">{subtitulo}</span>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------
// Formulario de inicio de sesión (sin cambios respecto al original)
// ---------------------------------------------------------------------------
function FormularioLogin() {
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

    if (faltaUsuario) { inputUsuario.current?.focus(); return; }
    if (faltaContrasena) { inputContrasena.current?.focus(); return; }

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
          onChange={(e) => { setUsuario(e.target.value); if (errorUsuario) setErrorUsuario(''); if (errorGeneral) setErrorGeneral(''); }}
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
          onChange={(e) => { setContrasena(e.target.value); if (errorContrasena) setErrorContrasena(''); if (errorGeneral) setErrorGeneral(''); }}
          error={errorContrasena}
          autoComplete="current-password"
          maxLength={64}
        />

        {errorGeneral && (
          <Aviso id="sesion-error" className="mt-4">{errorGeneral}</Aviso>
        )}

        <Button
          type="submit"
          variante="primary"
          tamano={52}
          className="mt-5 w-full"
          disabled={enviando}
          aria-busy={enviando}
        >
          {enviando
            ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
            : <LogIn size={16} aria-hidden="true" />}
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
  );
}

// ---------------------------------------------------------------------------
// Formulario de configuración inicial (primer administrador)
// ---------------------------------------------------------------------------
function FormularioRegistroInicial({ onCompletado }) {
  const [nombre, setNombre] = useState('');
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  const inputNombre = useRef(null);

  useEffect(() => {
    // Foco al primer campo al montar el formulario
    inputNombre.current?.focus();
  }, []);

  function limpiarError(campo) {
    if (errores[campo]) setErrores((prev) => { const next = { ...prev }; delete next[campo]; return next; });
    if (errorGeneral) setErrorGeneral('');
  }

  function validar() {
    const nuevos = {};
    if (!nombre.trim() || nombre.trim().length < 2)
      nuevos.nombre = 'El nombre debe tener al menos 2 caracteres.';
    if (!/^[A-Za-z0-9._-]{3,20}$/.test(usuario.trim()))
      nuevos.usuario = 'Entre 3 y 20 caracteres: letras, números, punto, guion o guion bajo.';
    if (contrasena.length < 6)
      nuevos.contrasena = 'La contraseña debe tener al menos 6 caracteres.';
    if (contrasena !== confirmar)
      nuevos.confirmar = 'Las contraseñas no coinciden.';
    return nuevos;
  }

  async function registrar(evento) {
    evento.preventDefault();

    const nuevosErrores = validar();
    if (Object.keys(nuevosErrores).length) {
      setErrores(nuevosErrores);
      return;
    }

    setEnviando(true);
    setErrorGeneral('');

    try {
      const nuevo = await registrarAdminInicial({
        nombre: nombre.trim(),
        usuario: usuario.trim(),
        contrasena,
      });
      // Generar comprobante PDF antes de mostrar el aviso de éxito
      imprimirCredenciales({
        nombre:   nuevo.nombre,
        usuario:  nuevo.usuario,
        contrasena,
        rol:      nuevo.rol,
        creadoEn: nuevo.creadoEn,
      });
      onCompletado(usuario.trim());
    } catch (error) {
      // Si el backend ya tiene un admin, el 403 se muestra como error general
      setErrorGeneral(error.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[448px] rounded-card border border-line bg-surface p-5 sm:p-6">
      {/* Cabecera del formulario */}
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10">
          <Settings2 size={18} className="text-brand" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-[-0.01em] text-ink">
            Configuración inicial
          </h1>
          <p className="mt-0.5 text-[13px] leading-5 text-ink-3">
            No existe ningún administrador. Registra la cuenta principal para
            comenzar a usar el sistema.
          </p>
        </div>
      </div>

      <form onSubmit={registrar} noValidate className="mt-5 space-y-4">
        <TextField
          id="setup-nombre"
          etiqueta="Nombre completo"
          inputRef={inputNombre}
          value={nombre}
          onChange={(e) => { setNombre(e.target.value); limpiarError('nombre'); }}
          onBlur={() => { if (nombre && nombre.trim().length < 2) setErrores((p) => ({ ...p, nombre: 'Al menos 2 caracteres.' })); }}
          error={errores.nombre}
          autoComplete="name"
          maxLength={60}
          placeholder="Ej. María García"
        />

        <TextField
          id="setup-usuario"
          etiqueta="Usuario"
          value={usuario}
          onChange={(e) => { setUsuario(e.target.value); limpiarError('usuario'); }}
          error={errores.usuario}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          placeholder="Ej. admin"
          hint="3–20 caracteres: letras, números, punto, guion o guion bajo."
        />

        <PasswordField
          id="setup-contrasena"
          etiqueta="Contraseña"
          value={contrasena}
          onChange={(e) => { setContrasena(e.target.value); limpiarError('contrasena'); limpiarError('confirmar'); }}
          error={errores.contrasena}
          autoComplete="new-password"
          maxLength={64}
          hint="Mínimo 6 caracteres."
        />

        <PasswordField
          id="setup-confirmar"
          etiqueta="Confirmar contraseña"
          value={confirmar}
          onChange={(e) => { setConfirmar(e.target.value); limpiarError('confirmar'); }}
          error={errores.confirmar}
          autoComplete="new-password"
          maxLength={64}
        />

        {errorGeneral && (
          <Aviso id="setup-error">{errorGeneral}</Aviso>
        )}

        <Button
          type="submit"
          variante="primary"
          tamano={52}
          className="w-full"
          disabled={enviando}
          aria-busy={enviando}
        >
          {enviando
            ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
            : <CheckCircle2 size={16} aria-hidden="true" />}
          {enviando ? 'Guardando…' : 'Crear administrador'}
        </Button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aviso de éxito tras completar el registro inicial
// ---------------------------------------------------------------------------
function AvisoRegistroExitoso({ usuarioRegistrado, onIniciarSesion }) {
  return (
    <div className="mx-auto w-full max-w-[448px] rounded-card border border-line bg-surface p-5 sm:p-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
        <CheckCircle2 size={24} className="text-emerald-600" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-lg font-bold tracking-[-0.01em] text-ink">
        Administrador creado
      </h2>
      <p className="mt-1.5 text-[13px] leading-5 text-ink-3">
        La cuenta <strong className="font-semibold text-ink">{usuarioRegistrado}</strong> fue
        registrada con rol Administrador. Ya puedes iniciar sesión.
      </p>
      <Button
        variante="primary"
        tamano={52}
        className="mt-5 w-full"
        onClick={onIniciarSesion}
      >
        <LogIn size={16} aria-hidden="true" />
        Ir a inicio de sesión
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente raíz: orquesta el estado del flujo First-Run
// ---------------------------------------------------------------------------

/**
 * Estados posibles del componente Login:
 *  'verificando'  — consultando GET /api/autenticacion/estado-inicial
 *  'login'        — estado normal, mostrar solo formulario de sesión
 *  'setup'        — no hay admin, mostrar formulario de registro inicial
 *  'completado'   — registro exitoso, mostrar aviso y botón para hacer login
 */
export default function Login() {
  const [modo, setModo] = useState('verificando');
  const [usuarioCreado, setUsuarioCreado] = useState('');

  useEffect(() => {
    let cancelado = false;

    getEstadoInicial()
      .then(({ requiereConfiguracion }) => {
        if (cancelado) return;
        setModo(requiereConfiguracion ? 'setup' : 'login');
      })
      .catch((err) => {
        // Solo usar el fallback 'login' si el backend no está disponible.
        // Cualquier otro error se registra en consola para facilitar el diagnóstico.
        console.error('[ParkControl] Error al verificar estado inicial:', err?.message ?? err);
        if (!cancelado) setModo('login');
      });

    return () => { cancelado = true; };
  }, []);

  function alCompletarSetup(usuario) {
    setUsuarioCreado(usuario);
    setModo('completado');
  }

  // ── Pantalla de carga mientras se consulta el estado ──────────────────
  if (modo === 'verificando') {
    return (
      <>
        <Header subtitulo="Verificando…" />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-12">
          <div className="mx-auto flex w-full max-w-[448px] items-center justify-center gap-2 py-16 text-[13px] text-ink-3">
            <RefreshCw size={14} className="animate-spin" aria-hidden="true" />
            Verificando configuración del sistema…
          </div>
        </main>
      </>
    );
  }

  // ── Aviso de registro completado ──────────────────────────────────────
  if (modo === 'completado') {
    return (
      <>
        <Header subtitulo="Acceso del personal" />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-12">
          <AvisoRegistroExitoso
            usuarioRegistrado={usuarioCreado}
            onIniciarSesion={() => setModo('login')}
          />
        </main>
      </>
    );
  }

  // ── Formulario de configuración inicial (First-Run) ───────────────────
  if (modo === 'setup') {
    return (
      <>
        <Header subtitulo="Configuración inicial" />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-12">
          <FormularioRegistroInicial onCompletado={alCompletarSetup} />
        </main>
      </>
    );
  }

  // ── Inicio de sesión normal (modo === 'login') ─────────────────────────
  return (
    <>
      <Header subtitulo="Acceso del personal" />
      <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-12">
        <FormularioLogin />
      </main>
    </>
  );
}
