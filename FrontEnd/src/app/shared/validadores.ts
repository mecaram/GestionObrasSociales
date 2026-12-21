import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { leerImporte } from './importes';

/** Valida que el campo esté vacío o contenga un importe no negativo (coma o punto decimal). */
export const validarImporte: ValidatorFn = (control: AbstractControl<string>): ValidationErrors | null => {
  const valor = leerImporte(control.value);
  return valor !== null && Number.isNaN(valor) ? { importe: true } : null;
};

/** Valida que el campo esté vacío o contenga un importe mayor que cero (coma o punto decimal). */
export const validarImportePositivo: ValidatorFn = (control: AbstractControl<string>): ValidationErrors | null => {
  const valor = leerImporte(control.value);
  if (valor === null) {
    return null;
  }
  if (Number.isNaN(valor)) {
    return { importe: true };
  }
  return valor > 0 ? null : { mayorQueCero: true };
};
