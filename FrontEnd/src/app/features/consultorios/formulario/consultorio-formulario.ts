import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { ConsultoriosService } from '../consultorios.service';

type CampoConsultorio = 'consultorio' | 'profesional' | 'importe';

/** Alta y modificación de un consultorio. El consultorio es obligatorio; profesional e importe, opcionales. */
@Component({
  selector: 'app-consultorio-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './consultorio-formulario.html',
})
export class ConsultorioFormulario {
  private readonly api = inject(ConsultoriosService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del consultorio en edición; null en un alta. */
  protected readonly idEdicion = ConsultorioFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idConsultorio'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/consultorios', this.idEdicion] : ['/archivos/consultorios'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    consultorio: ['', [Validators.required, Validators.maxLength(50)]],
    profesional: ['', [Validators.maxLength(50)]],
    importe: ['', [validarImportePositivo]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (c) => {
            this.form.patchValue({
              consultorio: c.consultorio ?? '',
              profesional: c.profesional ?? '',
              importe: importeParaEditar(c.importe),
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

  protected invalido(campo: CampoConsultorio): boolean {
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
      consultorio: v.consultorio.trim(),
      profesional: v.profesional.trim() || null,
      importe: leerImporte(v.importe),
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (c) =>
        this.router.navigate(['/archivos/consultorios', c.idConsultorio], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'El consultorio se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
