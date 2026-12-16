import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { leerImporte } from './importes';

/** Valida que el campo esté vacío o contenga un importe no negativo (coma o punto decimal). */
export const validarImporte: ValidatorFn = (control: AbstractControl<string>): ValidationErrors | null => {
  const valor = leerImporte(control.value);
  return valor !== null && Number.isNaN(valor) ? { importe: true } : null;
};
