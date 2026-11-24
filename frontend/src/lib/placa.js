/**
 * Normalización y validación de placas.
 * Espeja la regla del backend (normalizador.js): mayúsculas, sólo A-Z y 0-9,
 * mínimo 3 caracteres.
 */
const PLACA_MINIMA = 3;
const PLACA_MAXIMA = 10;

export function normalizarPlaca(valor = '') {
  return valor
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, PLACA_MAXIMA);
}

/** Devuelve el mensaje de error, o '' cuando la placa es válida. */
export function validarPlaca(valor = '') {
  const placa = normalizarPlaca(valor);
  if (!placa) return 'Ingresa la placa del vehículo.';
  if (placa.length < PLACA_MINIMA) {
    return `La placa debe tener al menos ${PLACA_MINIMA} caracteres.`;
  }
  return '';
}

/** RN-10: motocicleta sólo en cajones de moto; automóvil y SUV en cajones de auto. */
export function categoriaCompatible(tipoVehiculo) {
  return tipoVehiculo === 'MOTOCICLETA' ? 'MOTOCICLETA' : 'AUTOMOVIL';
}
