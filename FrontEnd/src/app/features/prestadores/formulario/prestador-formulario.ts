import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { normalizarCuit } from '../prestador.model';
import { PrestadoresService } from '../prestadores.service';

@Component({
  selector: 'app-prestador-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './prestador-formulario.html',
})
export class PrestadorFormulario {
  private readonly api = inject(PrestadoresService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del prestador en edición; null en un alta. */
  protected readonly idEdicion = PrestadorFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idPrestador'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion
    ? ['/archivos/prestadores', this.idEdicion]
    : ['/archivos/prestadores'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cantidadLiquidaciones = signal(0);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    cuit: ['', [Validators.required, validarCuit]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (e) => {
            this.form.patchValue({ nombre: e.nombre ?? '', cuit: e.cuit ?? '' });
            this.cantidadLiquidaciones.set(e.cantidadLiquidaciones);
            this.cargando.set(false);
          },
          error: (err) => {
            this.error.set(mensajeDeError(err));
            this.cargando.set(false);
          },
        });
    }
  }

  private static leerId(valor: string | null): number | null {
    return valor === null ? null : Number(valor);
  }

  protected invalido(campo: 'nombre' | 'cuit'): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  /** Al salir del campo, muestra el CUIT con guiones si es válido. */
  protected formatearCuit(): void {
    const cuit = normalizarCuit(this.form.controls.cuit.value);
    if (cuit) {
      this.form.controls.cuit.setValue(cuit);
    }
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = { nombre: v.nombre.trim(), cuit: normalizarCuit(v.cuit)! };
    const operacion =
      this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (e) =>
        this.router.navigate(['/archivos/prestadores', e.idPrestador], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'El prestador se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}

function validarCuit(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && normalizarCuit(control.value) === null ? { cuit: true } : null;
}
