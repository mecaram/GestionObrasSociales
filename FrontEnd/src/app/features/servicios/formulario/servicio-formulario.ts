import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte, importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { Consultorio } from '../../consultorios/consultorio.model';
import { ConsultoriosService } from '../../consultorios/consultorios.service';
import { describirConsultorio } from '../servicio.model';
import { ServiciosService } from '../servicios.service';

type CampoServicio = 'servicio' | 'idConsultorio' | 'importe' | 'cantidad';

/**
 * Alta y modificación de un servicio. Servicio, consultorio, importe y cantidad son obligatorios.
 * El total (importe × cantidad) se muestra mientras se carga y lo guarda la API, junto con la fecha de actualización.
 */
@Component({
  selector: 'app-servicio-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './servicio-formulario.html',
})
export class ServicioFormulario {
  private readonly api = inject(ServiciosService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del servicio en edición; null en un alta. */
  protected readonly idEdicion = ServicioFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idServicio'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/servicios', this.idEdicion] : ['/archivos/servicios'];

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly describirConsultorio = describirConsultorio;
  protected readonly consultorios = toSignal(
    inject(ConsultoriosService).todos().pipe(catchError(() => of<Consultorio[]>([]))),
    { initialValue: [] as Consultorio[] },
  );

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Consultorio guardado que ya no existe en la tabla de consultorios. */
  protected readonly consultorioInexistente = signal<number | null>(null);
  /** Fecha de la última actualización (solo en una modificación). */
  protected readonly actualizacion = signal<string | null>(null);

  protected readonly form = this.fb.group({
    servicio: ['', [Validators.required, Validators.maxLength(50)]],
    idConsultorio: this.fb.control<number | null>(null, Validators.required),
    importe: ['', [Validators.required, validarImportePositivo]],
    cantidad: this.fb.control<number | null>(1, [Validators.required, Validators.min(1), Validators.max(9999)]),
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** Total que se va a guardar: importe × cantidad; null mientras falte alguno. */
  protected readonly total = computed(() => {
    const { importe, cantidad } = this.valores();
    const valor = leerImporte(importe);
    return cantidad && valor !== null && !Number.isNaN(valor) ? Math.round(cantidad * valor * 100) / 100 : null;
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (s) => {
            const consultorioValido = s.consultorio !== null;
            this.consultorioInexistente.set(consultorioValido ? null : s.idConsultorio);
            this.actualizacion.set(s.actualizacion);
            this.form.patchValue({
              servicio: s.servicio ?? '',
              idConsultorio: consultorioValido ? s.idConsultorio : null,
              importe: importeParaEditar(s.importe),
              cantidad: s.cantidad ?? 1,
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

  protected invalido(campo: CampoServicio): boolean {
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
      servicio: v.servicio.trim(),
      idConsultorio: v.idConsultorio!,
      importe: leerImporte(v.importe)!,
      cantidad: v.cantidad!,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (s) =>
        this.router.navigate(['/archivos/servicios', s.idServicio], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'El servicio se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
