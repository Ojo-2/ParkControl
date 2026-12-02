import { useState } from 'react';
import Button from '../ui/Button.jsx';
import { PasswordField, SelectField, TextField } from '../ui/Campos.jsx';
import Aviso from '../ui/Aviso.jsx';
import TarjetaTotp from '../ui/TarjetaTotp.jsx';
import { crearUsuario } from '../../services/api.js';
import { ETIQUETA_ROL, ROL } from '../../lib/dominio.js';
import { construirOtpauthUri } from '../../lib/totp.js';
import { imprimirCredenciales } from '../../lib/imprimirCredenciales.js';

function normalizarIdentificador(valor) {
  return valor
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 20);
}

export default function FormularioUsuario({ onCreado, onCancelar }) {
  const [nombre, setNombre] = useState('');
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [rol, setRol] = useState(ROL.CAJERO);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  // Alta en dos pasos: crear cuenta → configurar authenticator → confirmar.
  const [alta, setAlta] = useState(null);

  async function altaCuenta(evento) {
    evento.preventDefault();

    const nuevosErrores = {};
    if (nombre.trim().length < 2) nuevosErrores.nombre = 'Escribe el nombre completo.';
    if (usuario.length < 3) nuevosErrores.usuario = 'El usuario debe tener al menos 3 caracteres.';
    if (contrasena.length < 6) nuevosErrores.contrasena = 'La contraseña debe tener al menos 6 caracteres.';

    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length) return;

    setEnviando(true);
    setErrorGeneral('');

    try {
      const nuevo = await crearUsuario({ nombre: nombre.trim(), usuario, contrasena, rol });
      // El backend devuelve el material TOTP una única vez.
      setAlta({
        nuevo,
        secretoTotp: nuevo.secretoTotp,
        otpauthUri: nuevo.otpauthUri ?? construirOtpauthUri(nuevo.usuario, nuevo.secretoTotp),
      });
    } catch (error) {
      if (error.message.includes('usuario')) {
        setErrores({ usuario: error.message });
      } else if (error.message.includes('contraseña')) {
        setErrores({ contrasena: error.message });
      } else {
        setErrorGeneral(error.message);
      }
    } finally {
      setEnviando(false);
    }
  }

  function alConfirmarTotp() {
    imprimirCredenciales({
      nombre:    alta.nuevo.nombre,
      usuario:   alta.nuevo.usuario,
      contrasena,          // se usa antes de que sea descartada
      rol:       alta.nuevo.rol,
      creadoEn:  alta.nuevo.creadoEn,
    });
    onCreado(alta.nuevo);
  }

  // ── Paso 2: authenticator obligatorio antes de dar de alta ───────────
  if (alta) {
    return (
      <div className="mt-3 rounded-control border border-line-soft bg-canvas p-3">
        <p className="text-sm font-semibold text-ink">
          Cuenta creada: {alta.nuevo.nombre}
        </p>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Entrega el QR a la persona para que configure su authenticator; sin él
          no podrá recuperar la contraseña.
        </p>
        <div className="mt-3">
          <TarjetaTotp
            otpauthUri={alta.otpauthUri}
            secretoTotp={alta.secretoTotp}
            usuario={alta.nuevo.usuario}
            onConfirmado={alConfirmarTotp}
          />
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={altaCuenta}
      noValidate
      className="mt-3 rounded-control border border-line-soft bg-canvas p-3"
    >
      <p className="text-sm font-semibold text-ink">Nueva cuenta</p>

      <TextField
        id="usuario-nombre"
        etiqueta="Nombre completo"
        className="mt-3"
        value={nombre}
        onChange={(evento) => {
          setNombre(evento.target.value);
          if (errores.nombre) setErrores({});
        }}
        error={errores.nombre}
        autoComplete="name"
        maxLength={60}
        placeholder="Ej. Marta Solís"
      />

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <TextField
          id="usuario-identificador"
          etiqueta="Usuario de acceso"
          mono
          value={usuario}
          onChange={(evento) => {
            setUsuario(normalizarIdentificador(evento.target.value));
            if (errores.usuario) setErrores({});
          }}
          error={errores.usuario}
          hint="3 a 20 caracteres, sin espacios."
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          placeholder="marta"
        />

        <PasswordField
          id="usuario-contrasena"
          etiqueta="Contraseña"
          value={contrasena}
          onChange={(evento) => {
            setContrasena(evento.target.value);
            if (errores.contrasena) setErrores({});
          }}
          error={errores.contrasena}
          hint="Mínimo 6 caracteres."
          autoComplete="new-password"
          maxLength={64}
        />
      </div>

      <SelectField
        id="usuario-rol"
        etiqueta="Rol"
        className="mt-3"
        value={rol}
        onChange={(evento) => setRol(evento.target.value)}
        hint="El rol define las vistas a las que puede entrar la cuenta."
      >
        {Object.values(ROL).map((valor) => (
          <option key={valor} value={valor}>
            {ETIQUETA_ROL[valor]}
          </option>
        ))}
      </SelectField>

      {errorGeneral && (
        <Aviso id="usuario-error" className="mt-3">
          {errorGeneral}
        </Aviso>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button tamano={44} onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" variante="primary" tamano={44} disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Guardando…' : 'Crear cuenta'}
        </Button>
      </div>
    </form>
  );
}
