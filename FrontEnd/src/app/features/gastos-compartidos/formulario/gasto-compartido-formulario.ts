import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha, hoy } from '../../../shared/fechas';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { Cierre } from '../../cierres/cierre.model';
import { CierresService } from '../../cierres/cierres.service';
import { Consultorio } from '../../consultorios/consultorio.model';
import { ConsultoriosService } from '../../consultorios/consultorios.service';
import { MESES } from '../../liquidaciones/liquidacion.model';
import { MetodoPago } from '../../metodos-de-pago/metodo-pago.model';
import { MetodosPagoService } from '../../metodos-de-pago/metodos-de-pago.service';
import { describirConsultorio } from '../../servicios/servicio.model';
import { GastosCompartidosService } from '../gastos-compartidos.service';

type CampoGastoCompartido = 'idConsultorio' | 'periodoMes' | 'periodoAnio' | 'importe' | 'fechaCobranza' | 'idMetodoPago';

/**
 * Alta y modificación de un gasto compartido: consultorio, período (mes y año), importe,
 * fecha de cobranza y método de pago.
 * En un alta propone el mes y el año actuales, la fecha de hoy y,
 * al elegir el consultorio, su importe. El cierre activo solo se muestra: lo asigna la API.
 */
@Component({
  selector: 'app-gasto-compartido-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './gasto-compartido-formulario.html',
})
export class GastoCompartidoFormulario {
  private readonly api = inject(GastosCompartidosService);
  private readonly cierres = inject(CierresService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del gasto en edición; null en un alta. */
  protected readonly idEdicion = GastoCompartidoFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idGastoCompartido'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/gastos-compartidos', this.idEdicion] : ['/archivos/gastos-compartidos'];

  protected readonly describirConsultorio = describirConsultorio;
  protected readonly consultorios = toSignal(
    inject(ConsultoriosService).todos().pipe(catchError(() => of<Consultorio[]>([]))),
    { initialValue: [] as Consultorio[] },
  );
  protected readonly metodosPago = toSignal(
    inject(MetodosPagoService).todos().pipe(catchError(() => of<MetodoPago[]>([]))),
    { initialValue: [] as MetodoPago[] },
  );
  protected readonly formatearFecha = formatearFecha;
  protected readonly meses = MESES;
  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Consultorio guardado que ya no existe en la tabla de consultorios. */
  protected readonly consultorioInexistente = signal<number | null>(null);
  /** Método de pago guardado que ya no existe en la tabla de métodos de pago. */
  protected readonly metodoInexistente = signal<number | null>(null);
  /** Cierre del gasto: el activo en un alta, el que ya tiene en una modificación. */
  protected readonly cierre = signal<Pick<Cierre, 'idCierre' | 'fechaApertura'> | null>(null);
  /** El cierre del gasto está cerrado: no se puede modificar. */
  protected readonly bloqueado = signal(false);
  /** Motivo por el que no hay un cierre para asignar. */
  protected readonly errorCierre = signal<string | null>(null);

  protected readonly form = this.fb.group({
    idConsultorio: this.fb.control<number | null>(null, Validators.required),
    periodoMes: this.fb.control<number | null>(new Date().getMonth() + 1, Validators.required),
    periodoAnio: this.fb.control<number | null>(new Date().getFullYear(), [
      Validators.required,
      Validators.min(2000),
      Validators.max(2100),
    ]),
    importe: ['', [Validators.required, validarImportePositivo]],
    fechaCobranza: [hoy(), Validators.required],
    idMetodoPago: this.fb.control<number | null>(null, Validators.required),
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (g) => {
            if (g.cierreCerrado) {
              this.error.set(`El cierre N.º ${g.idCierre} está cerrado: el gasto no se puede modificar.`);
              this.bloqueado.set(true);
              this.cargando.set(false);
              return;
            }
            const consultorioValido = g.consultorio !== null;
            this.consultorioInexistente.set(consultorioValido ? null : g.idConsultorio);
            const metodoValido = g.metodoPago !== null;
            this.metodoInexistente.set(metodoValido ? null : g.idMetodoPago);
            if (g.idCierre !== null) {
              this.cierre.set({ idCierre: g.idCierre, fechaApertura: g.cierreFechaApertura });
            } else {
              this.cargarCierreActivo();
            }
            this.form.patchValue({
              idConsultorio: consultorioValido ? g.idConsultorio : null,
              periodoMes: g.periodoMes,
              periodoAnio: g.periodoAnio,
              importe: importeParaEditar(g.importe),
              fechaCobranza: g.fechaCobranza ?? '',
              idMetodoPago: metodoValido ? g.idMetodoPago : null,
            });
            this.cargando.set(false);
          },
          error: (err) => {
            this.error.set(mensajeDeError(err));
            this.cargando.set(false);
          },
        });
    } else {
      this.cargarCierreActivo();
      this.form.controls.idConsultorio.valueChanges
        .pipe(takeUntilDestroyed())
        .subscribe((idConsultorio) => this.proponerImporte(idConsultorio));
    }
  }

  private cargarCierreActivo(): void {
    this.cierres.activo().subscribe({
      next: (c) => this.cierre.set(c),
      error: (err) => this.errorCierre.set(mensajeDeError(err)),
    });
  }

  /** Propone el importe del consultorio elegido, salvo que el usuario ya haya escrito otro. */
  private proponerImporte(idConsultorio: number | null): void {
    const importe = this.form.controls.importe;
    if (importe.dirty && importe.value.trim()) {
      return;
    }
    const consultorio = this.consultorios().find((c) => c.idConsultorio === idConsultorio);
    importe.reset(importeParaEditar(consultorio?.importe ?? null));
  }

  private static leerId(valor: string | null): number | null {
    return valor === null ? null : Number(valor);
  }

  protected invalido(campo: CampoGastoCompartido): boolean {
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
      idConsultorio: v.idConsultorio!,
      periodoMes: v.periodoMes!,
      periodoAnio: v.periodoAnio!,
      importe: leerImporte(v.importe)!,
      fechaCobranza: v.fechaCobranza,
      idMetodoPago: v.idMetodoPago!,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (g) =>
        this.router.navigate(['/archivos/gastos-compartidos', g.idGastoCompartido], {
          state: {
            mensaje: this.esEdicion
              ? 'Los cambios se guardaron correctamente.'
              : 'El gasto compartido se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
