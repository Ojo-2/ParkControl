import { useEffect, useMemo, useRef, useState } from 'react';
import { Bike, Car, LogIn, RefreshCw, Truck } from 'lucide-react';
import { registrarEntrada, getSuscripcionPorPlaca } from '../services/api.js';
import { categoriaCompatible, normalizarPlaca, validarPlaca } from '../lib/placa.js';
import { conteo, fechaHora } from '../lib/formato.js';
import Button from './ui/Button.jsx';
import { SelectField, TextField } from './ui/Campos.jsx';
import GrupoOpciones from './ui/GrupoOpciones.jsx';
import Aviso from './ui/Aviso.jsx';
import Comprobante from './ui/Comprobante.jsx';
import EscanerPlaca from './EscanerPlaca.jsx';

const TIPOS = [
  { valor: 'AUTOMOVIL', etiqueta: 'Automóvil', icono: Car },
  { valor: 'SUV', etiqueta: 'SUV / Camioneta', icono: Truck },
  { valor: 'MOTOCICLETA', etiqueta: 'Motocicleta', icono: Bike },
];

const ETIQUETA_TIPO = Object.fromEntries(TIPOS.map((tipo) => [tipo.valor, tipo.etiqueta]));

export default function PanelEntrada({ pisos, cargandoTablero, onRegistrado }) {
  const [placa, setPlaca] = useState('');
  const [tipo, setTipo] = useState('AUTOMOVIL');
  const [cajonId, setCajonId] = useState('');
  const [errorPlaca, setErrorPlaca] = useState('');
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [comprobante, setComprobante] = useState(null);
  const [suscripcion, setSuscripcion] = useState(null); // badge abonado
  const inputPlaca = useRef(null);
  const refTitulo = useRef(null);

  // Consultar suscripción cada vez que la placa tiene formato válido
  useEffect(() => {
    const placaNorm = normalizarPlaca(placa);
    if (placaNorm.length < 3) { setSuscripcion(null); return; }
    let cancelado = false;
    getSuscripcionPorPlaca(placaNorm)
      .then((s) => { if (!cancelado) setSuscripcion(s); })
      .catch(() => { if (!cancelado) setSuscripcion(null); });
    return () => { cancelado = true; };
  }, [placa]);

  /** RN-10: sólo cajones libres de la categoría compatible con el vehículo. */
  const disponibles = useMemo(() => {
    const categoria = categoriaCompatible(tipo);
    return pisos.flatMap((piso) =>
      piso.cajones
        .filter((cajon) => cajon.estado === 'DISPONIBLE' && cajon.categoria === categoria)
        .map((cajon) => ({ ...cajon, pisoNombre: piso.nombre })),
    );
  }, [pisos, tipo]);

  useEffect(() => {
    if (comprobante) refTitulo.current?.focus();
  }, [comprobante]);

  /*
   * La selección se deriva en el render: si el cajón elegido dejó de estar
   * libre (cambió el tipo de vehículo, o se registró una entrada), se toma el
   * primero disponible en lugar de guardar un id que ya no existe.
   */
  const cajonSeleccionadoId = disponibles.some((cajon) => cajon.id === cajonId)
    ? cajonId
    : disponibles[0]?.id ?? '';
  const cajonSeleccionado =
    disponibles.find((cajon) => cajon.id === cajonSeleccionadoId) ?? null;
  const pisoNombre = comprobante
    ? pisos.find((piso) => piso.id === comprobante.pisoId)?.nombre
    : '';

  function alCambiarPlaca(evento) {
    setPlaca(normalizarPlaca(evento.target.value));
    if (errorPlaca) setErrorPlaca('');
    if (errorGeneral) setErrorGeneral('');
  }

  function alLeerPlaca(lectura, tipoDetectado) {
    setPlaca(normalizarPlaca(lectura));
    if (tipoDetectado) setTipo(tipoDetectado);
    setErrorPlaca('');
    setErrorGeneral('');
  }

  async function registrar(evento) {
    evento.preventDefault();

    const errorDePlaca = validarPlaca(placa);
    if (errorDePlaca) {
      setErrorPlaca(errorDePlaca);
      setErrorGeneral('');
      inputPlaca.current?.focus();
      return;
    }
    if (!cajonSeleccionadoId) {
      setErrorGeneral('Selecciona un cajón disponible para continuar.');
      return;
    }

    setEnviando(true);
    setErrorPlaca('');
    setErrorGeneral('');

    try {
      const estancia = await registrarEntrada({
        placa: normalizarPlaca(placa),
        tipoVehiculo: tipo,
        cajonId: cajonSeleccionadoId,
      });
      setComprobante(estancia);
      setPlaca('');
      onRegistrado?.();
    } catch (error) {
      setErrorGeneral(error.message);
    } finally {
      setEnviando(false);
    }
  }

  function nuevaEntrada() {
    setComprobante(null);
    setPlaca('');
    setErrorGeneral('');
    requestAnimationFrame(() => inputPlaca.current?.focus());
  }

  if (comprobante) {
    return (
      <Comprobante
        titulo="Entrada registrada"
        descripcion={`El cajón ${comprobante.codigoCajon} queda ocupado${pisoNombre ? ` en ${pisoNombre}` : ''}.`}
        refTitulo={refTitulo}
        filas={[
          { etiqueta: 'Placa', valor: comprobante.placa, mono: true },
          { etiqueta: 'Cajón', valor: `${comprobante.codigoCajon}${pisoNombre ? ` · ${pisoNombre}` : ''}`, mono: true },
          {
            etiqueta: 'Vehículo',
            valor: ETIQUETA_TIPO[comprobante.tipoVehiculo] ?? comprobante.tipoVehiculo,
          },
          { etiqueta: 'Hora de entrada', valor: fechaHora(comprobante.fechaEntrada), mono: true },
          { etiqueta: 'Folio de estancia', valor: comprobante.id, mono: true, ancho: true },
        ]}
        acciones={
          <Button variante="secondary" tamano={44} onClick={nuevaEntrada}>
            Nueva entrada
          </Button>
        }
      />
    );
  }

  return (
    <form onSubmit={registrar} noValidate className="rounded-card border border-line bg-surface">
      <div className="grid gap-5 p-4 sm:p-5 lg:min-h-[448px] lg:grid-cols-[minmax(0,1fr)_minmax(320px,466px)] lg:gap-6">
        {/* Datos de la entrada */}
        <div className="flex min-w-0 flex-col">
          <TextField
            id="placa-entrada"
            etiqueta="Placa del vehículo"
            inputRef={inputPlaca}
            value={placa}
            onChange={alCambiarPlaca}
            onBlur={() => setErrorPlaca(validarPlaca(placa) && placa ? validarPlaca(placa) : '')}
            maxLength={10}
            placeholder="Ej. ABC123"
            mono
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            autoCapitalize="characters"
            error={errorPlaca}
            hint="Hasta 10 caracteres. Se guarda en mayúsculas, sin guiones."
          />

          <EscanerPlaca onLeida={alLeerPlaca} deshabilitado={enviando} />

          <GrupoOpciones
            className="mt-5"
            id="tipo-vehiculo"
            etiqueta="Tipo de vehículo"
            valor={tipo}
            onCambiar={setTipo}
            opciones={TIPOS}
            deshabilitado={enviando}
          />

          <SelectField
            className="mt-5"
            id="cajon-entrada"
            etiqueta="Cajón disponible"
            value={cajonSeleccionadoId}
            onChange={(evento) => setCajonId(evento.target.value)}
            disabled={cargandoTablero || disponibles.length === 0}
            hint={`${conteo(disponibles.length, 'cajón libre', 'cajones libres')} para ${ETIQUETA_TIPO[tipo]}`}
          >
            {disponibles.length === 0 ? (
              <option value="">
                {cargandoTablero ? 'Cargando cajones…' : 'Sin cajones disponibles'}
              </option>
            ) : (
              disponibles.map((cajon) => (
                <option key={cajon.id} value={cajon.id}>
                  {cajon.codigo} — {cajon.pisoNombre}
                </option>
              ))
            )}
          </SelectField>

          {!cargandoTablero && disponibles.length === 0 && (
            <Aviso tono="atencion" className="mt-3">
              Sin cajones libres para {ETIQUETA_TIPO[tipo]}.
            </Aviso>
          )}
        </div>

        {/* Resumen y acción */}
        <div className="flex flex-col border-t border-line-soft pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <dl>
            <div className="flex items-baseline justify-between gap-4 border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Vehículo</dt>
              <dd className="text-sm font-medium text-ink">{ETIQUETA_TIPO[tipo]}</dd>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-4 border-b border-line-soft pb-2">
              <dt className="text-[13px] text-ink-3">Cajones libres</dt>
              <dd className="text-sm font-medium tabular-nums text-ink">{disponibles.length}</dd>
            </div>
            {suscripcion && (
              <div className="mt-2 flex items-center justify-between gap-4 rounded-control border border-emerald-200 bg-emerald-50 px-3 py-2">
                <span className="text-[13px] font-semibold text-emerald-700">Abonado</span>
                <span className="text-xs text-emerald-600 text-right leading-tight">
                  {suscripcion.nombre}<br />
                  Vence: {suscripcion.fechaVencimiento?.slice(0, 10)}
                </span>
              </div>
            )}
          </dl>

          <div className="mt-auto pt-6">
            {errorGeneral && (
              <Aviso id="entrada-error" className="mb-3">
                {errorGeneral}
              </Aviso>
            )}

            <div className="mb-3.5 flex items-baseline justify-between gap-4">
              <span className="text-[13px] font-medium text-ink-3">Cajón asignado</span>
              <span className="flex items-baseline gap-2 text-right">
                {cajonSeleccionado ? (
                  <>
                    <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
                      {cajonSeleccionado.codigo}
                    </span>
                    <span className="text-sm text-ink-3">{cajonSeleccionado.pisoNombre}</span>
                  </>
                ) : (
                  <span className="text-sm text-ink-3">—</span>
                )}
              </span>
            </div>

            <Button
              type="submit"
              variante="primary"
              tamano={52}
              className="w-full"
              disabled={enviando || disponibles.length === 0}
              aria-busy={enviando}
            >
              {enviando ? (
                <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <LogIn size={16} aria-hidden="true" />
              )}
              {enviando ? 'Registrando…' : 'Registrar entrada'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
