import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of, tap } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { hoy } from '../../../shared/fechas';
import { MESES, Prestador } from '../liquidacion.model';
import { LiquidacionesService } from '../liquidaciones.service';

type CampoLiquidacion = 'periodoMes' | 'periodoAnio' | 'titulo' | 'idPrestador' | 'fechaLiquidacion';

@Component({
  selector: 'app-liquidacion-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './liquidacion-formulario.html',
})
export class LiquidacionFormulario {
  private readonly api = inject(LiquidacionesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Id de la liquidación en edición; null en un alta. */
  protected readonly idEdicion = LiquidacionFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idLiquidacion'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/procesos/liquidaciones', this.idEdicion] : ['/procesos/liquidaciones'];

  protected readonly meses = MESES;
  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    periodoMes: this.fb.control<number | null>(null, Validators.required),
    periodoAnio: this.fb.control<number | null>(null, [Validators.required, Validators.min(2000), Validators.max(2100)]),
    titulo: ['', [Validators.maxLength(50)]],
    idPrestador: this.fb.control<number | null>(null, Validators.required),
    fechaLiquidacion: [hoy(), [Validators.required]],
  });

  /** En un alta con un solo prestador, se elige solo. */
  protected readonly prestadores = toSignal(
    this.api.prestadores().pipe(
      tap((lista) => {
        if (!this.esEdicion && lista.length === 1 && this.form.controls.idPrestador.value === null) {
          this.form.controls.idPrestador.setValue(lista[0].idPrestador);
        }
      }),
      catchError(() => of<Prestador[]>([])),
    ),
    { initialValue: [] as Prestador[] },
  );

  private readonly periodo = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  /** Título que arma la API si se deja vacío. */
  protected readonly tituloSugerido = computed(() => {
    const { periodoMes, periodoAnio } = this.periodo();
    return periodoMes && periodoAnio ? `${MESES[periodoMes - 1]}/${periodoAnio}` : 'Mes/Año';
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (l) => {
            this.form.patchValue({
              periodoMes: l.periodoMes,
              periodoAnio: l.periodoAnio,
              titulo: l.titulo ?? '',
              idPrestador: l.idPrestador,
              fechaLiquidacion: l.fechaLiquidacion ?? '',
            });
            this.cargando.set(false);
          },
          error: (err) => {
            this.error.set(mensajeDeError(err));
            this.cargando.set(false);
          },
        });
    } else {
      // Alta: propone el mes anterior al actual, que es el que se suele liquidar.
      const fecha = new Date();
      fecha.setDate(1);
      fecha.setMonth(fecha.getMonth() - 1);
      this.form.patchValue({ periodoMes: fecha.getMonth() + 1, periodoAnio: fecha.getFullYear() });
    }
  }

  private static leerId(valor: string | null): number | null {
    return valor === null ? null : Number(valor);
  }

  protected invalido(campo: CampoLiquidacion): boolean {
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
      periodoMes: v.periodoMes!,
      periodoAnio: v.periodoAnio!,
      titulo: v.titulo.trim() || null,
      idPrestador: v.idPrestador!,
      fechaLiquidacion: v.fechaLiquidacion,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (l) =>
        this.router.navigate(['/procesos/liquidaciones', l.idLiquidacion], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'La liquidación se dio de alta. Ahora podés cargar sus renglones.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
