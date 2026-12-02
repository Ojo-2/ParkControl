import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, LogIn, RefreshCw, Settings2 } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { PasswordField, TextField } from '../components/ui/Campos.jsx';
import Aviso from '../components/ui/Aviso.jsx';
import Modal from '../components/ui/Modal.jsx';
import TarjetaTotp from '../components/ui/TarjetaTotp.jsx';
import { useSesion } from '../hooks/useSesion.js';
import { getEstadoInicial, registrarAdminInicial, recuperarContrasenaTotp } from '../services/api.js';
import { construirOtpauthUri } from '../lib/totp.js';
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
// Modal de recuperación de contraseña con código TOTP (RNF-08)
// ---------------------------------------------------------------------------
function ModalRecuperacion({ onCerrar, onRestablecida, usuarioInicial = '' }) {
  const [usuario, setUsuario] = useState(usuarioInicial);
  const [codigo, setCodigo] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  function limpiarError(campo) {
    if (errores[campo]) setErrores((prev) => { const next = { ...prev }; delete next[campo]; return next; });
    if (errorGeneral) setErrorGeneral('');
  }

  async function restablecer(evento) {
    evento.preventDefault();

    const nuevos = {};
    if (!usuario.trim()) nuevos.usuario = 'Ingresa tu usuario.';
    if (!/^\d{6}$/.test(codigo.replace(/\s+/g, ''))) nuevos.codigo = 'El código debe tener 6 dígitos.';
    if (nueva.length < 6) nuevos.nueva = 'La contraseña debe tener al menos 6 caracteres.';
    if (nueva !== confirmar) nuevos.confirmar = 'Las contraseñas no coinciden.';

    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    setErrorGeneral('');

    try {
      await recuperarContrasenaTotp({
        usuario: usuario.trim(),
        codigoTotp: codigo.replace(/\s+/g, ''),
        nuevaContrasena: nueva,
      });
      onRestablecida(usuario.trim());
    } catch (error) {
      setErrorGeneral(error.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo="Recuperar contraseña" onCerrar={onCerrar}>
      <p className="text-[13px] leading-5 text-ink-3">
        Abre <strong className="font-medium text-ink-2">Microsoft Authenticator</strong>,
        toca la cuenta de ParkControl y captura el código de 6 dígitos que
        muestre en ese momento.
      </p>

      <form onSubmit={restablecer} noValidate className="mt-4 space-y-4">
        <TextField
          id="rec-usuario"
          etiqueta="Usuario"
          value={usuario}
          onChange={(e) => { setUsuario(e.target.value); limpiarError('usuario'); }}
          error={errores.usuario}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          autoFocus
        />

        <TextField
          id="rec-codigo"
          etiqueta="Código del autenticador"
          mono
          value={codigo}
          onChange={(e) => { setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6)); limpiarError('codigo'); }}
          error={errores.codigo}
          hint="6 dígitos · se regenera cada 30 segundos."
          autoComplete="one-time-code"
          inputMode="numeric"
          placeholder="123456"
        />

        <PasswordField
          id="rec-nueva"
          etiqueta="Nueva contraseña"
          value={nueva}
          onChange={(e) => { setNueva(e.target.value); limpiarError('nueva'); limpiarError('confirmar'); }}
          error={errores.nueva}
          autoComplete="new-password"
          maxLength={64}
          hint="Mínimo 6 caracteres."
        />

        <PasswordField
          id="rec-confirmar"
          etiqueta="Confirmar contraseña"
          value={confirmar}
          onChange={(e) => { setConfirmar(e.target.value); limpiarError('confirmar'); }}
          error={errores.confirmar}
          autoComplete="new-password"
          maxLength={64}
        />

        {errorGeneral && <Aviso id="rec-error">{errorGeneral}</Aviso>}

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button tamano={44} onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" variante="primary" tamano={44} disabled={enviando} aria-busy={enviando}>
            <KeyRound size={16} aria-hidden="true" />
            {enviando ? 'Verificando…' : 'Restablecer contraseña'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Formulario de inicio de sesión
// ---------------------------------------------------------------------------
function FormularioLogin() {
  const { iniciarSesion } = useSesion();

  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [errorUsuario, setErrorUsuario] = useState('');
  const [errorContrasena, setErrorContrasena] = useState('');
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [restablecida, setRestablecida] = useState(false);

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
        La cuenta define el acceso: Caja y Abonados para el rol Cajero; reportes,
        tarifas y administración para el rol Administrador.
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

        {restablecida && (
          <Aviso id="sesion-restablecida" tono="exito" className="mt-4">
            Contraseña actualizada. Ya puedes iniciar sesión con la nueva.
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
          {enviando
            ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
            : <LogIn size={16} aria-hidden="true" />}
          {enviando ? 'Entrando…' : 'Entrar'}
        </Button>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => { setRecuperando(true); setRestablecida(false); }}
            className="text-[13px] font-medium text-brand underline underline-offset-2 hover:text-brand/80"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </form>

      {recuperando && (
        <ModalRecuperacion
          usuarioInicial={usuario}
          onCerrar={() => setRecuperando(false)}
          onRestablecida={() => {
            setRecuperando(false);
            setRestablecida(true);
            setContrasena('');
            requestAnimationFrame(() => inputContrasena.current?.focus());
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pantalla de bienvenida / onboarding del primer administrador
// ---------------------------------------------------------------------------
function PantallaSetup({ onCompletado }) {
  return (
    <div className="mx-auto w-full max-w-[860px]">
      {/* Hero de bienvenida */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand shadow-lg">
          <span className="text-2xl font-black tracking-tight text-white">P</span>
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.02em] text-ink sm:text-4xl">
          ¡Bienvenido a <span className="text-brand">ParkControl</span>!
        </h1>
        <p className="mt-3 text-[15px] leading-6 text-ink-3 sm:text-base">
          Sistema de gestión integral de estacionamientos.<br className="hidden sm:block" />
          Configura tu cuenta principal para comenzar.
        </p>
      </div>

      {/* Capacidades */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { emoji: '🅿️', titulo: 'Control de caja',    desc: 'Registra entradas, cobra salidas y gestiona cajones en tiempo real.' },
          { emoji: '💲', titulo: 'Tarifas dinámicas',  desc: 'Configura precios por hora, fracciones y franjas nocturnas.' },
          { emoji: '📊', titulo: 'Reportes',           desc: 'Consulta ingresos diarios, ocupación y exporta a PDF o CSV.' },
          { emoji: '🏗️', titulo: 'Infraestructura',   desc: 'Administra pisos, cajones, usuarios y suscripciones.' },
        ].map(({ emoji, titulo, desc }) => (
          <div key={titulo} className="rounded-card border border-line bg-surface p-4">
            <div className="text-2xl">{emoji}</div>
            <p className="mt-2 text-sm font-semibold text-ink">{titulo}</p>
            <p className="mt-1 text-[12px] leading-4 text-ink-3">{desc}</p>
          </div>
        ))}
      </div>

      {/* Formulario de registro */}
      <div className="rounded-card border border-brand/30 bg-surface p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10">
            <Settings2 size={18} className="text-brand" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Registrar Administrador Principal</h2>
            <p className="text-[13px] text-ink-3">Esta cuenta tendrá acceso completo al sistema.</p>
          </div>
        </div>
        <FormularioRegistroInicial onCompletado={onCompletado} />
      </div>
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
  // Material TOTP devuelto una sola vez por el backend tras crear la cuenta.
  const [totp, setTotp] = useState(null);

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

      // La respuesta trae secretoTotp + otpauthUri una única vez:
      // hay que configurar el authenticator antes de continuar.
      setTotp({
        usuario: nuevo.usuario,
        secretoTotp: nuevo.secretoTotp,
        otpauthUri: nuevo.otpauthUri ?? construirOtpauthUri(nuevo.usuario, nuevo.secretoTotp),
      });
    } catch (error) {
      // Si el backend ya tiene un admin, el 403 se muestra como error general
      setErrorGeneral(error.message);
    } finally {
      setEnviando(false);
    }
  }

  function alConfirmarTotp() {
    // Comprobante PDF de credenciales (contraseña en claro, una sola vez).
    imprimirCredenciales({
      nombre:   nombre.trim(),
      usuario: usuario.trim(),
      contrasena,
      rol:     'ADMINISTRADOR',
      creadoEn: new Date().toISOString(),
    });
    onCompletado(usuario.trim());
  }

  // ── Tarjeta del authenticator: obligatoria antes de terminar ──────────
  if (totp) {
    return (
      <TarjetaTotp
        otpauthUri={totp.otpauthUri}
        secretoTotp={totp.secretoTotp}
        usuario={totp.usuario}
        onConfirmado={alConfirmarTotp}
      />
    );
  }

  return (
    <form onSubmit={registrar} noValidate className="space-y-4">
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
        <Header subtitulo="Configuración inicial · Bienvenido" />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-12">
          <PantallaSetup onCompletado={alCompletarSetup} />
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
