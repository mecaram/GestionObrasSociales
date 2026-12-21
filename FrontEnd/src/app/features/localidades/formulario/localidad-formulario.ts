import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { LocalidadesService } from '../localidades.service';

@Component({
  selector: 'app-localidad-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './localidad-formulario.html',
})
export class LocalidadFormulario {
  private readonly api = inject(LocalidadesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código de la localidad en edición; null en un alta. */
  protected readonly idEdicion = LocalidadFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idLocalidad'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion
    ? ['/archivos/localidades', this.idEdicion]
    : ['/archivos/localidades'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(50)]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (e) => {
            this.form.patchValue({ nombre: e.nombre ?? '' });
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
        this.router.navigate(['/archivos/localidades', e.idLocalidad], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'La localidad se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
