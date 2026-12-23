import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { MESES } from '../../liquidaciones/liquidacion.model';
import { SUSCRIPCIONES } from '../importe-suscripcion.model';
import { ImportesSuscripcionesService } from '../importes-suscripciones.service';

type CampoImporteSuscripcion = 'suscripcion' | 'periodoMes' | 'periodoAnio' | 'importe';

/**
 * Alta y modificación de un importe de suscripción: suscripción (Panteón o Sindicato), período (mes y año) e importe.
 * En un alta propone el mes y el año actuales.
 */
@Component({
  selector: 'app-importe-suscripcion-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './importe-suscripcion-formulario.html',
})
export class ImporteSuscripcionFormulario {
  private readonly api = inject(ImportesSuscripcionesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del importe en edición; null en un alta. */
  protected readonly idEdicion = ImporteSuscripcionFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idImporteSuscripcion'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/importes-suscripciones', this.idEdicion] : ['/archivos/importes-suscripciones'];

  protected readonly suscripciones = SUSCRIPCIONES;
  protected readonly meses = MESES;
  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    suscripcion: ['', [Validators.required]],
    periodoMes: this.fb.control<number | null>(new Date().getMonth() + 1, Validators.required),
    periodoAnio: this.fb.control<number | null>(new Date().getFullYear(), [
      Validators.required,
      Validators.min(2000),
      Validators.max(2100),
    ]),
    importe: ['', [Validators.required, validarImportePositivo]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (i) => {
            this.form.patchValue({
              suscripcion: i.suscripcion ?? '',
              periodoMes: i.periodoMes,
              periodoAnio: i.periodoAnio,
              importe: importeParaEditar(i.importe),
            });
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

  protected invalido(campo: CampoImporteSuscripcion): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = {
      suscripcion: v.suscripcion,
      periodoMes: v.periodoMes!,
      periodoAnio: v.periodoAnio!,
      importe: leerImporte(v.importe)!,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (i) =>
        this.router.navigate(['/archivos/importes-suscripciones', i.idImporteSuscripcion], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'El importe de suscripción se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
