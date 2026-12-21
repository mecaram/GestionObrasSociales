import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { CuentasService } from '../cuentas.service';

/** Alta y modificación de una cuenta. La cuenta es obligatoria; el grupo, opcional, con sugerencias de los ya usados. */
@Component({
  selector: 'app-cuenta-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cuenta-formulario.html',
})
export class CuentaFormulario {
  private readonly api = inject(CuentasService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código de la cuenta en edición; null en un alta. */
  protected readonly idEdicion = CuentaFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idCuenta'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/cuentas', this.idEdicion] : ['/archivos/cuentas'];

  protected readonly grupos = toSignal(this.api.grupos().pipe(catchError(() => of<string[]>([]))), {
    initialValue: [] as string[],
  });
  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    cuenta: ['', [Validators.required, Validators.maxLength(50)]],
    grupo: ['', [Validators.maxLength(50)]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (c) => {
            this.form.patchValue({ cuenta: c.cuenta ?? '', grupo: c.grupo ?? '' });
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
    const control = this.form.controls.cuenta;
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = { cuenta: v.cuenta.trim(), grupo: v.grupo.trim() || null };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (c) =>
        this.router.navigate(['/archivos/cuentas', c.idCuenta], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'La cuenta se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
