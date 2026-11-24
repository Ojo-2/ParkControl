import { useState } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { cx } from '../../lib/cx.js';

/*
 * Campos de formulario con etiqueta visible asociada por for/id.
 * El borde usa #6B7280 y no #D1D5DB: 1px de #D1D5DB sobre blanco da 1.49:1 y
 * el mínimo para límites de controles es 3:1.
 */
const CONTROL =
  'w-full rounded-control border border-field-line bg-surface text-[15px] text-ink placeholder:text-ink-4 disabled:border-line disabled:bg-canvas disabled:text-ink-3';

/** Estilo base de control, para campos que la pantalla compone a mano. */
export const CLASE_CONTROL = CONTROL;

function Etiqueta({ id, children }) {
  return (
    <label
      htmlFor={id}
      className="block text-[13px] font-medium leading-[18px] text-ink-2"
    >
      {children}
    </label>
  );
}

function Mensajes({ id, hint, error }) {
  return (
    <>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-4 text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-busy-ink">
          {error}
        </p>
      )}
    </>
  );
}

export function TextField({
  id,
  etiqueta,
  error,
  hint,
  mono = false,
  inputRef,
  className,
  ...props
}) {
  const descrito =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={className}>
      <Etiqueta id={id}>{etiqueta}</Etiqueta>
      <input
        id={id}
        ref={inputRef}
        aria-invalid={error ? true : undefined}
        aria-describedby={descrito}
        className={cx(
          CONTROL,
          'mt-2 h-13 px-3.5',
          mono && 'font-mono text-base font-semibold tracking-[0.02em] tabular-nums',
          error && 'border-busy-ink',
        )}
        {...props}
      />
      <Mensajes id={id} hint={hint} error={error} />
    </div>
  );
}

/**
 * Campo numérico con la unidad dentro del control (MXN, %, min). El sufijo es
 * decorativo: la unidad real va en la etiqueta o en el texto de ayuda.
 */
export function NumberField({
  id,
  etiqueta,
  error,
  hint,
  sufijo,
  className,
  ...props
}) {
  const descrito =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={className}>
      <Etiqueta id={id}>{etiqueta}</Etiqueta>
      <div className="relative mt-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          aria-invalid={error ? true : undefined}
          aria-describedby={descrito}
          className={cx(
            CONTROL,
            'h-13 px-3.5 font-mono text-base font-semibold tabular-nums',
            sufijo && 'pr-14',
            error && 'border-busy-ink',
          )}
          {...props}
        />
        {sufijo && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] font-medium text-ink-4"
          >
            {sufijo}
          </span>
        )}
      </div>
      <Mensajes id={id} hint={hint} error={error} />
    </div>
  );
}

/**
 * Contraseña con botón de mostrar/ocultar. El botón es 44×44 dentro del
 * control y su estado se anuncia con aria-pressed.
 */
export function PasswordField({
  id,
  etiqueta,
  error,
  hint,
  inputRef,
  className,
  autoComplete = 'current-password',
  ...props
}) {
  const [visible, setVisible] = useState(false);

  const descrito =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={className}>
      <Etiqueta id={id}>{etiqueta}</Etiqueta>
      <div className="relative mt-2">
        <input
          id={id}
          ref={inputRef}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrito}
          className={cx(CONTROL, 'h-13 pl-3.5 pr-14', error && 'border-busy-ink')}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((actual) => !actual)}
          aria-pressed={visible}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          className="absolute inset-y-1 right-1 inline-flex h-11 w-11 items-center justify-center rounded-control text-ink-3 transition-colors hover:bg-canvas"
        >
          {visible ? (
            <EyeOff size={16} aria-hidden="true" />
          ) : (
            <Eye size={16} aria-hidden="true" />
          )}
        </button>
      </div>
      <Mensajes id={id} hint={hint} error={error} />
    </div>
  );
}

export function SelectField({
  id,
  etiqueta,
  error,
  hint,
  className,
  children,
  ...props
}) {
  const descrito =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={className}>
      <Etiqueta id={id}>{etiqueta}</Etiqueta>
      <div className="relative mt-2">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrito}
          className={cx(CONTROL, 'h-13 appearance-none pl-3.5 pr-11')}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-3"
        />
      </div>
      <Mensajes id={id} hint={hint} error={error} />
    </div>
  );
}
