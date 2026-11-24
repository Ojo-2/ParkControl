import { useRef, useState } from 'react';
import { Save, Undo2 } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { CLASE_CONTROL, TextField } from '../ui/Campos.jsx';
import Aviso from '../ui/Aviso.jsx';
import { actualizarTarifas } from '../../services/api.js';
import { moneda } from '../../lib/formato.js';
import { cx } from '../../lib/cx.js';

/*
 * Cada concepto se muestra como una fila "vigente → nuevo": el importe que la
 * caja cobra hoy queda a la vista junto al campo que lo reemplaza, y los tres
 * conceptos se guardan con una sola acción porque son una misma política.
 */
const CONCEPTOS = [
  {
    clave: 'tarifaBaseHora',
    id: 'tarifa-hora',
    etiqueta: 'Primera hora',
    ayuda: 'Cubre del minuto 1 al 60 de la estancia.',
  },
  {
    clave: 'cuotaFraccion15',
    id: 'tarifa-fraccion',
    etiqueta: 'Fracción de 15 min',
    ayuda: 'Se suma por cada 15 min o fracción después de la primera hora.',
  },
  {
    clave: 'tarifaNocturnaFija',
    id: 'tarifa-nocturna',
    etiqueta: 'Tarifa nocturna',
    ayuda: 'Importe fijo cuando la estancia toca la franja nocturna.',
  },
];

const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function borradorDesde(tarifas) {
  return {
    tarifaBaseHora: String(tarifas?.tarifaBaseHora ?? ''),
    cuotaFraccion15: String(tarifas?.cuotaFraccion15 ?? ''),
    tarifaNocturnaFija: String(tarifas?.tarifaNocturnaFija ?? ''),
    inicioDiurno: tarifas?.inicioDiurno ?? '06:00',
    finDiurno: tarifas?.finDiurno ?? '22:00',
  };
}

function validar(borrador) {
  const errores = {};

  CONCEPTOS.forEach(({ clave }) => {
    const valor = Number(borrador[clave]);

    if (borrador[clave] === '' || !Number.isFinite(valor)) {
      errores[clave] = 'Ingresa un importe.';
      return;
    }
    if (clave === 'tarifaNocturnaFija' ? valor < 0 : valor <= 0) {
      errores[clave] =
        clave === 'tarifaNocturnaFija'
          ? 'El importe no puede ser negativo.'
          : 'El importe debe ser mayor que cero.';
    }
  });

  if (!FORMATO_HORA.test(borrador.inicioDiurno)) {
    errores.inicioDiurno = 'Usa el formato HH:MM.';
  }
  if (!FORMATO_HORA.test(borrador.finDiurno)) {
    errores.finDiurno = 'Usa el formato HH:MM.';
  }
  if (borrador.inicioDiurno === borrador.finDiurno) {
    errores.finDiurno = 'La franja no puede iniciar y terminar a la misma hora.';
  }

  return errores;
}

export default function FormularioTarifas({ tarifas, onGuardado }) {
  const [borrador, setBorrador] = useState(() => borradorDesde(tarifas));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);

  const refHora = useRef(null);
  const refFraccion = useRef(null);
  const refNocturna = useRef(null);
  const refInicio = useRef(null);
  const refFin = useRef(null);

  const refs = {
    tarifaBaseHora: refHora,
    cuotaFraccion15: refFraccion,
    tarifaNocturnaFija: refNocturna,
    inicioDiurno: refInicio,
    finDiurno: refFin,
  };

  const original = borradorDesde(tarifas);
  const sinCambios = JSON.stringify(borrador) === JSON.stringify(original);

  const baseValida = Number.isFinite(Number(borrador.tarifaBaseHora))
    ? Number(borrador.tarifaBaseHora)
    : null;

  function cambiar(clave, valor) {
    setBorrador((actual) => ({ ...actual, [clave]: valor }));
    setErrores((actual) => {
      if (!actual[clave]) return actual;
      const { [clave]: _descartado, ...resto } = actual;
      return resto;
    });
    if (errorGeneral) setErrorGeneral('');
    if (confirmado) setConfirmado(false);
  }

  function descartar() {
    setBorrador(original);
    setErrores({});
    setErrorGeneral('');
    setConfirmado(false);
  }

  async function guardar(evento) {
    evento.preventDefault();

    const nuevosErrores = validar(borrador);
    setErrores(nuevosErrores);

    const primeroInvalido = Object.keys(nuevosErrores)[0];
    if (primeroInvalido) {
      refs[primeroInvalido]?.current?.focus();
      return;
    }

    setGuardando(true);
    setErrorGeneral('');

    try {
      const actualizadas = await actualizarTarifas({
        tarifaBaseHora: Number(borrador.tarifaBaseHora),
        cuotaFraccion15: Number(borrador.cuotaFraccion15),
        tarifaNocturnaFija: Number(borrador.tarifaNocturnaFija),
        inicioDiurno: borrador.inicioDiurno,
        finDiurno: borrador.finDiurno,
      });
      setConfirmado(true);
      onGuardado(actualizadas);
    } catch (error) {
      setErrorGeneral(error.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} noValidate className="mt-3">
      <div className="divide-y divide-line-soft border-y border-line-soft">
        {CONCEPTOS.map(({ clave, id, etiqueta, ayuda }) => {
          const vigente = tarifas?.[clave];
          const error = errores[clave];

          return (
            <div
              key={clave}
              className="grid gap-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_190px] sm:items-center sm:gap-5"
            >
              <div className="min-w-0">
                <label htmlFor={id} className="text-sm font-medium text-ink">
                  {etiqueta}
                </label>
                <p className="mt-0.5 text-xs leading-4 text-ink-3">
                  Vigente{' '}
                  <span className="font-mono font-medium tabular-nums text-ink-2">
                    {moneda(vigente)}
                  </span>{' '}
                  · {ayuda}
                </p>
              </div>

              <div>
                <div className="relative">
                  <input
                    id={id}
                    ref={refs[clave]}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={borrador[clave]}
                    onChange={(evento) => cambiar(clave, evento.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={cx(
                      CLASE_CONTROL,
                      'h-13 px-3.5 pr-14 font-mono text-base font-semibold tabular-nums',
                      error && 'border-busy-ink',
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] font-medium text-ink-4"
                  >
                    MXN
                  </span>
                </div>
                {error && (
                  <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-busy-ink">
                    {error}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        <div className="grid gap-3 py-3.5 sm:grid-cols-2 sm:gap-5">
          <TextField
            id="franja-inicio"
            etiqueta="Inicio de la franja diurna"
            type="time"
            inputRef={refInicio}
            value={borrador.inicioDiurno}
            onChange={(evento) => cambiar('inicioDiurno', evento.target.value)}
            error={errores.inicioDiurno}
          />
          <TextField
            id="franja-fin"
            etiqueta="Fin de la franja diurna"
            type="time"
            inputRef={refFin}
            value={borrador.finDiurno}
            onChange={(evento) => cambiar('finDiurno', evento.target.value)}
            error={errores.finDiurno}
            hint="Fuera de esta franja se aplica la tarifa nocturna."
          />
        </div>
      </div>

      {baseValida !== null && baseValida > 0 && (
        <p className="mt-3 text-[13px] text-ink-3">
          Ejemplo: primera hora de automóvil{' '}
          <span className="font-mono font-medium tabular-nums text-ink-2">
            {moneda(baseValida)}
          </span>{' '}
          con IVA incluido.
        </p>
      )}

      {errorGeneral && (
        <Aviso id="tarifas-error" className="mt-3">
          {errorGeneral}
        </Aviso>
      )}

      {confirmado && (
        <Aviso tono="exito" className="mt-3">
          Tarifas guardadas. La caja ya cotiza con estos importes.
        </Aviso>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          tamano={44}
          onClick={descartar}
          disabled={sinCambios || guardando}
          className="order-2 sm:order-1"
        >
          <Undo2 size={15} aria-hidden="true" />
          Descartar cambios
        </Button>
        <Button
          type="submit"
          variante="primary"
          tamano={52}
          disabled={guardando || sinCambios}
          aria-busy={guardando}
          className="order-1 sm:order-2"
        >
          <Save size={16} aria-hidden="true" />
          {guardando ? 'Guardando…' : 'Guardar tarifas'}
        </Button>
      </div>
    </form>
  );
}
