import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { cx } from '../../lib/cx.js';

/**
 * Tabla de datos con dos estructuras excluyentes: tabla real desde 640px y
 * lista de fichas por debajo. Sólo una se monta, así que el lector de pantalla
 * no recorre el contenido dos veces y el teléfono nunca necesita scroll
 * horizontal.
 *
 * columnas: [{ clave, encabezado, render?, mono?, numerico?, acciones? }]
 * La primera columna identifica la fila; la marcada con `acciones` va al final.
 */
export default function TablaDatos({
  titulo,
  columnas,
  filas,
  claveFila,
  vacio,
  cargando = false,
  cargandoTexto = 'Cargando información…',
  className,
}) {
  const esCompacto = !useMediaQuery('(min-width: 640px)');

  const valor = (columna, fila) =>
    columna.render ? columna.render(fila) : fila[columna.clave];

  if (cargando) {
    return (
      <div
        aria-busy="true"
        aria-live="polite"
        className={cx(
          'rounded-control border border-line-soft bg-canvas px-4 py-8 text-center text-sm text-ink-3',
          className,
        )}
      >
        {cargandoTexto}
      </div>
    );
  }

  if (filas.length === 0) {
    return (
      <div
        className={cx(
          'rounded-control border border-line-soft bg-canvas px-4 py-8 text-center',
          className,
        )}
      >
        {vacio}
      </div>
    );
  }

  if (esCompacto) {
    const identificador = columnas[0];
    const resto = columnas.slice(1).filter((columna) => !columna.acciones);
    const acciones = columnas.find((columna) => columna.acciones);

    return (
      <ul className={cx('overflow-hidden rounded-control border border-line', className)}>
        {filas.map((fila) => (
          <li
            key={fila[claveFila]}
            className="border-b border-line-soft bg-surface p-3 last:border-b-0"
          >
            <p
              className={cx(
                'text-[15px] font-semibold text-ink',
                identificador.mono && 'font-mono tabular-nums tracking-[0.02em]',
              )}
            >
              {valor(identificador, fila)}
            </p>

            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
              {resto.map((columna) => (
                <div key={columna.clave} className="min-w-0">
                  <dt className="text-xs leading-4 text-ink-3">{columna.encabezado}</dt>
                  <dd
                    className={cx(
                      'mt-0.5 text-[13px] font-medium text-ink-2',
                      columna.mono && 'font-mono tabular-nums',
                    )}
                  >
                    {valor(columna, fila)}
                  </dd>
                </div>
              ))}
            </dl>

            {acciones && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line-soft pt-3">
                {valor(acciones, fila)}
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div
      role="region"
      aria-label={titulo}
      tabIndex={0}
      className={cx(
        'overflow-x-auto rounded-control border border-line',
        className,
      )}
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{titulo}</caption>
        <thead>
          <tr className="border-b border-line bg-canvas">
            {columnas.map((columna) => (
              <th
                key={columna.clave}
                scope="col"
                className={cx(
                  'h-11 px-3 text-[13px] font-semibold text-ink-2',
                  columna.numerico || columna.mono ? 'text-right' : 'text-left',
                )}
              >
                {columna.acciones ? <span className="sr-only">Acciones</span> : columna.encabezado}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr
              key={fila[claveFila]}
              className="border-b border-line-soft last:border-b-0 hover:bg-canvas"
            >
              {columnas.map((columna) => (
                <td
                  key={columna.clave}
                  className={cx(
                    'h-11 px-3 align-middle text-ink-2',
                    columna.mono && 'font-mono tabular-nums',
                    columna.numerico || columna.mono ? 'text-right' : 'text-left',
                  )}
                >
                  {valor(columna, fila)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
