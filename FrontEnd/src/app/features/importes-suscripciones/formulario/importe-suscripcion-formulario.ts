import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { MESES } from '../../liquidaciones/liquidacion.model';
import { MAX_PERIODOS_RANGO, SUSCRIPCIONES, describirPeriodo } from '../importe-suscripcion.model';
import { ImportesSuscripcionesService } from '../importes-suscripciones.service';

type CampoImporteSuscripcion = 'suscripcion' | 'periodoMes' | 'periodoAnio' | 'mesHasta' | 'anioHasta' | 'importe';

/** Cantidad de meses del rango, ambos extremos incluidos; null si falta algún dato. */
function contarPeriodos(form: AbstractControl): number | null {
  const mesDesde = form.get('periodoMes')?.value;
  const anioDesde = form.get('periodoAnio')?.value;
  const mesHasta = form.get('mesHasta')?.value;
  const anioHasta = form.get('anioHasta')?.value;
  return mesDesde && anioDesde && mesHasta && anioHasta ? anioHasta * 12 + mesHasta - (anioDesde * 12 + mesDesde) + 1 : null;
}

function validarRango(form: AbstractControl): ValidationErrors | null {
  const cantidad = form.get('rango')?.value ? contarPeriodos(form) : null;
  if (cantidad === null) {
    return null;
  }
  return cantidad < 1 ? { rangoInvertido: true } : cantidad > MAX_PERIODOS_RANGO ? { rangoLargo: true } : null;
}

/**
 * Alta y modificación de un importe de suscripción: suscripción (Panteón o Sindicato), período (mes y año) e importe.
 * En un alta propone el mes y el año actuales, y permite cargar el mismo importe para un rango de períodos:
 * se genera un registro por cada mes.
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

  protected readonly maxPeriodos = MAX_PERIODOS_RANGO;

  protected readonly form = this.fb.group({
    suscripcion: ['', [Validators.required]],
    periodoMes: this.fb.control<number | null>(new Date().getMonth() + 1, Validators.required),
    periodoAnio: this.fb.control<number | null>(new Date().getFullYear(), [
      Validators.required,
      Validators.min(2000),
      Validators.max(2100),
    ]),
    rango: [false],
    // Deshabilitados (y sin validar) mientras no se cargue un rango.
    mesHasta: this.fb.control<number | null>({ value: null, disabled: true }, Validators.required),
    anioHasta: this.fb.control<number | null>({ value: null, disabled: true }, [
      Validators.required,
      Validators.min(2000),
      Validators.max(2100),
    ]),
    importe: ['', [Validators.required, validarImportePositivo]],
  }, { validators: validarRango });

  constructor() {
    const { rango, periodoMes, periodoAnio, mesHasta, anioHasta } = this.form.controls;
    rango.valueChanges.pipe(takeUntilDestroyed()).subscribe((activo) => {
      if (activo) {
        // Propone como fin el mismo período de inicio.
        mesHasta.reset(mesHasta.value ?? periodoMes.value);
        anioHasta.reset(anioHasta.value ?? periodoAnio.value);
        mesHasta.enable();
        anioHasta.enable();
      } else {
        mesHasta.disable();
        anioHasta.disable();
      }
    });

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

  /** Aviso de lo que se va a generar: "Se van a generar 6 registros, de Enero/2026 a Junio/2026." */
  protected resumenRango(): string | null {
    const { periodoMes, periodoAnio, mesHasta, anioHasta } = this.form.controls;
    const cantidad = contarPeriodos(this.form);
    if (cantidad === null || this.form.errors || periodoAnio.invalid || anioHasta.invalid) {
      return null;
    }
    const desde = describirPeriodo(periodoMes.value, periodoAnio.value);
    return cantidad === 1
      ? `Se va a generar 1 registro, de ${desde}.`
      : `Se van a generar ${cantidad} registros, de ${desde} a ${describirPeriodo(mesHasta.value, anioHasta.value)}, cada uno con el importe completo.`;
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    if (v.rango) {
      this.guardarRango();
      return;
    }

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

  private guardarRango(): void {
    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.error.set(null);
    this.api
      .crearRango({
        suscripcion: v.suscripcion,
        mesDesde: v.periodoMes!,
        anioDesde: v.periodoAnio!,
        mesHasta: v.mesHasta!,
        anioHasta: v.anioHasta!,
        importe: leerImporte(v.importe)!,
      })
      .subscribe({
        next: (creados) => {
          const suscripcion = SUSCRIPCIONES.find((s) => s.valor === v.suscripcion)?.descripcion ?? v.suscripcion;
          const desde = describirPeriodo(v.periodoMes, v.periodoAnio);
          this.router.navigate(['/archivos/importes-suscripciones'], {
            state: {
              mensaje:
                creados.length === 1
                  ? `Se dio de alta el importe de ${suscripcion} de ${desde}.`
                  : `Se dieron de alta ${creados.length} importes de ${suscripcion}, de ${desde} a ${describirPeriodo(v.mesHasta, v.anioHasta)}.`,
            },
          });
        },
        error: (err) => {
          this.error.set(mensajeDeError(err));
          this.guardando.set(false);
        },
      });
  }
}
