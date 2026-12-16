import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { EspecialidadesService } from '../especialidades.service';

@Component({
  selector: 'app-especialidad-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './especialidad-formulario.html',
})
export class EspecialidadFormulario {
  private readonly api = inject(EspecialidadesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código de la especialidad en edición; null en un alta. */
  protected readonly idEdicion = EspecialidadFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idEspecialidad'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion
    ? ['/archivos/especialidades', this.idEdicion]
    : ['/archivos/especialidades'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cantidadMedicos = signal(0);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (e) => {
            this.form.patchValue({ nombre: e.nombre ?? '' });
            this.cantidadMedicos.set(e.cantidadMedicos);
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

  protected invalido(): boolean {
    const control = this.form.controls.nombre;
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const datos = { nombre: this.form.getRawValue().nombre.trim() };
    const operacion =
      this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (e) =>
        this.router.navigate(['/archivos/especialidades', e.idEspecialidad], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'La especialidad se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
