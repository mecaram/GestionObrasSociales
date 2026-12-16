import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImporte } from '../../../shared/validadores';
import { CategoriasService } from '../categorias.service';

@Component({
  selector: 'app-categoria-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './categoria-formulario.html',
})
export class CategoriaFormulario {
  private readonly api = inject(CategoriasService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Letra de la categoría en edición; null en un alta. */
  protected readonly idEdicion = inject(ActivatedRoute).snapshot.paramMap.get('idCategoria');
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/categorias', this.idEdicion] : ['/archivos/categorias'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    idCategoria: ['', [Validators.required, Validators.pattern(/^[A-Za-z]$/)]],
    diferenciado: ['', [validarImporte]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      // La letra es la clave de la categoría: no se modifica.
      this.form.controls.idCategoria.disable();
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (c) => {
            this.form.patchValue({ idCategoria: c.idCategoria, diferenciado: importeParaEditar(c.diferenciado) });
            this.cargando.set(false);
          },
          error: (err) => {
            this.error.set(mensajeDeError(err));
            this.cargando.set(false);
          },
        });
    }
  }

  protected invalido(campo: 'idCategoria' | 'diferenciado'): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const diferenciado = leerImporte(v.diferenciado);
    const operacion =
      this.idEdicion !== null
        ? this.api.actualizar(this.idEdicion, { diferenciado })
        : this.api.crear({ idCategoria: v.idCategoria.trim().toUpperCase(), diferenciado });

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (c) =>
        this.router.navigate(['/archivos/categorias', c.idCategoria], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'La categoría se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
