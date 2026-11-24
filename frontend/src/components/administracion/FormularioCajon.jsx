import { useState } from 'react';
import Button from '../ui/Button.jsx';
import { SelectField, TextField } from '../ui/Campos.jsx';
import Aviso from '../ui/Aviso.jsx';
import { crearCajon } from '../../services/api.js';
import { CATEGORIA_CAJON, ETIQUETA_CATEGORIA } from '../../lib/dominio.js';

/** Mismo alfabeto que usa el backend para el código: A-Z, 0-9 y guion. */
function normalizarCodigo(valor) {
  return valor
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 6);
}

export default function FormularioCajon({ pisos, onCreado, onCancelar }) {
  const [codigo, setCodigo] = useState('');
  const [pisoId, setPisoId] = useState(pisos[0]?.id ?? '');
  const [categoria, setCategoria] = useState(CATEGORIA_CAJON.AUTOMOVIL);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function alta(evento) {
    evento.preventDefault();

    const nuevosErrores = {};
    if (codigo.length < 2) nuevosErrores.codigo = 'El código debe tener al menos 2 caracteres.';
    if (!pisoId) nuevosErrores.piso = 'Selecciona un piso.';

    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length) return;

    setEnviando(true);
    setErrorGeneral('');

    try {
      const nuevo = await crearCajon({ pisoId, codigo, categoria });
      onCreado(nuevo);
    } catch (error) {
      /* Un código repetido es un error del campo, no del formulario. */
      if (error.message.includes('código')) {
        setErrores({ codigo: error.message });
      } else {
        setErrorGeneral(error.message);
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={alta}
      noValidate
      className="mt-3 rounded-control border border-line-soft bg-canvas p-3"
    >
      <p className="text-sm font-semibold text-ink">Nuevo cajón</p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <TextField
          id="cajon-codigo"
          etiqueta="Código"
          mono
          value={codigo}
          onChange={(evento) => {
            setCodigo(normalizarCodigo(evento.target.value));
            if (errores.codigo) setErrores({});
          }}
          error={errores.codigo}
          hint="Hasta 6 caracteres. Ej. A-04"
          maxLength={6}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="characters"
          placeholder="A-04"
        />

        <SelectField
          id="cajon-piso"
          etiqueta="Piso"
          value={pisoId}
          onChange={(evento) => setPisoId(evento.target.value)}
          error={errores.piso}
        >
          {pisos.map((piso) => (
            <option key={piso.id} value={piso.id}>
              {piso.nombre}
            </option>
          ))}
        </SelectField>
      </div>

      <SelectField
        id="cajon-categoria"
        etiqueta="Categoría"
        className="mt-3"
        value={categoria}
        onChange={(evento) => setCategoria(evento.target.value)}
        hint="Automóvil admite también SUV. Motocicleta sólo motos."
      >
        {Object.values(CATEGORIA_CAJON).map((valor) => (
          <option key={valor} value={valor}>
            {ETIQUETA_CATEGORIA[valor]}
          </option>
        ))}
      </SelectField>

      {errorGeneral && (
        <Aviso id="cajon-error" className="mt-3">
          {errorGeneral}
        </Aviso>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button tamano={44} onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" variante="primary" tamano={44} disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Guardando…' : 'Crear cajón'}
        </Button>
      </div>
    </form>
  );
}
