import { useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { NumberField, TextField } from '../ui/Campos.jsx';
import Aviso from '../ui/Aviso.jsx';
import { actualizarDescuento, crearDescuento } from '../../services/api.js';
import { cx } from '../../lib/cx.js';

const NUEVA = { id: null, nombre: '', porcentaje: '' };

/**
 * Promociones que la caja puede aplicar al cobrar. Archivar conserva el
 * registro: la promoción deja de ofrecerse pero no se borra del historial de
 * configuración.
 */
export default function ListaPromociones({ descuentos = [], onCambiado }) {
  const [formulario, setFormulario] = useState(null);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [ocupado, setOcupado] = useState(null);

  function abrirNueva() {
    setFormulario(NUEVA);
    setErrores({});
    setErrorGeneral('');
  }

  function abrirEdicion(descuento) {
    setFormulario({
      id: descuento.id,
      nombre: descuento.nombre,
      porcentaje: String(descuento.porcentaje),
    });
    setErrores({});
    setErrorGeneral('');
  }

  function cerrar() {
    setFormulario(null);
    setErrores({});
    setErrorGeneral('');
  }

  function cambiar(clave, valor) {
    setFormulario((actual) => ({ ...actual, [clave]: valor }));
    setErrores((actual) => {
      if (!actual[clave]) return actual;
      const { [clave]: _descartado, ...resto } = actual;
      return resto;
    });
    if (errorGeneral) setErrorGeneral('');
  }

  async function guardar(evento) {
    evento.preventDefault();

    const nuevosErrores = {};
    const nombre = formulario.nombre.trim();
    const porcentaje = Number(formulario.porcentaje);

    if (nombre.length < 2 || nombre.length > 40) {
      nuevosErrores.nombre = 'El nombre debe tener entre 2 y 40 caracteres.';
    }
    if (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje > 100) {
      nuevosErrores.porcentaje = 'El descuento debe ser mayor que 0 y hasta 100.';
    }

    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length) return;

    setGuardando(true);
    setErrorGeneral('');

    try {
      const tarifas = formulario.id
        ? await actualizarDescuento(formulario.id, { nombre, porcentaje })
        : await crearDescuento({ nombre, porcentaje });

      onCambiado(tarifas);
      cerrar();
    } catch (error) {
      setErrorGeneral(error.message);
    } finally {
      setGuardando(false);
    }
  }

  async function alternar(descuento) {
    setOcupado(descuento.id);
    setErrorGeneral('');

    try {
      const tarifas = await actualizarDescuento(descuento.id, { activo: !descuento.activo });
      onCambiado(tarifas);
    } catch (error) {
      setErrorGeneral(error.message);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="mt-3">
      {errorGeneral && (
        <Aviso id="promociones-error" className="mb-3">
          {errorGeneral}
        </Aviso>
      )}

      {descuentos.length === 0 ? (
        <p className="rounded-control border border-line-soft bg-canvas px-4 py-6 text-center text-sm text-ink-3">
          Sin promociones registradas.
        </p>
      ) : (
        <ul className="divide-y divide-line-soft border-y border-line-soft">
          {descuentos.map((descuento) => {
            const activa = descuento.activo !== false;

            return (
              <li
                key={descuento.id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{descuento.nombre}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
                    <span>
                      Descuento{' '}
                      <span className="font-mono font-medium tabular-nums text-ink-2">
                        {descuento.porcentaje}%
                      </span>
                    </span>
                    <span aria-hidden="true" className="h-3 w-px bg-line" />
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className={cx(
                          'h-[7px] w-[7px] rounded-full',
                          activa ? 'bg-free-ink' : 'bg-ink-4',
                        )}
                      />
                      {activa ? 'Activa' : 'Archivada'}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    tamano={44}
                    onClick={() => abrirEdicion(descuento)}
                    aria-label={`Editar ${descuento.nombre}`}
                    className="px-2.5 sm:px-3"
                  >
                    <Pencil size={15} aria-hidden="true" />
                    <span className="hidden sm:inline">Editar</span>
                  </Button>
                  <Button
                    tamano={44}
                    variante={activa ? 'peligro' : 'secondary'}
                    onClick={() => alternar(descuento)}
                    disabled={ocupado === descuento.id}
                    aria-label={
                      activa ? `Archivar ${descuento.nombre}` : `Reactivar ${descuento.nombre}`
                    }
                    className="px-2.5 sm:px-3"
                  >
                    {activa ? (
                      <Archive size={15} aria-hidden="true" />
                    ) : (
                      <ArchiveRestore size={15} aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{activa ? 'Archivar' : 'Reactivar'}</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {formulario ? (
        <form
          onSubmit={guardar}
          noValidate
          className="mt-3 rounded-control border border-line-soft bg-canvas p-3"
        >
          <p className="text-sm font-semibold text-ink">
            {formulario.id ? 'Editar promoción' : 'Nueva promoción'}
          </p>

          <TextField
            id="promocion-nombre"
            etiqueta="Nombre de la promoción"
            className="mt-3"
            value={formulario.nombre}
            onChange={(evento) => cambiar('nombre', evento.target.value)}
            error={errores.nombre}
            maxLength={40}
            autoComplete="off"
            placeholder="Ej. Adulto mayor"
          />

          <NumberField
            id="promocion-porcentaje"
            etiqueta="Descuento sobre el total"
            className="mt-3"
            sufijo="%"
            min="1"
            max="100"
            step="1"
            value={formulario.porcentaje}
            onChange={(evento) => cambiar('porcentaje', evento.target.value)}
            error={errores.porcentaje}
            placeholder="10"
          />

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button tamano={44} onClick={cerrar}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variante="primary"
              tamano={44}
              disabled={guardando}
              aria-busy={guardando}
            >
              {guardando ? 'Guardando…' : 'Guardar promoción'}
            </Button>
          </div>
        </form>
      ) : (
        <Button tamano={44} onClick={abrirNueva} className="mt-3 w-full sm:w-auto">
          <Plus size={15} aria-hidden="true" />
          Nueva promoción
        </Button>
      )}
    </div>
  );
}
