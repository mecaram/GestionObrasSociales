import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SelectorBeneficiario } from './selector-beneficiario';

/** Campo de formulario para buscar un beneficiario por apellido y nombre y elegirlo de las sugerencias. */
@Component({
  selector: 'app-campo-beneficiario',
  imports: [ReactiveFormsModule],
  templateUrl: './campo-beneficiario.html',
  // El formulario que lo contiene marca los errores desde afuera (markAllAsTouched), sin señales que avisen a este componente.
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CampoBeneficiario {
  readonly sel = input.required<SelectorBeneficiario>();
  /** id del campo de texto; también se usa para la lista de sugerencias. */
  readonly idCampo = input.required<string>();
  readonly etiqueta = input.required<string>();
  /** Cómo nombrarlo en los avisos: "Buscá y elegí el beneficiario". */
  readonly quien = input.required<string>();
}
