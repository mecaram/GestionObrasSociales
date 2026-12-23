import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte, importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { BeneficiariosService } from '../../beneficiarios/beneficiarios.service';
import { CampoBeneficiario } from '../../beneficiarios/campo-beneficiario/campo-beneficiario';
import { SelectorBeneficiario } from '../../beneficiarios/campo-beneficiario/selector-beneficiario';
import { Cierre } from '../../cierres/cierre.model';
import { CierresService } from '../../cierres/cierres.service';
import { ImporteSuscripcion } from '../../importes-suscripciones/importe-suscripcion.model';
import { ImportesSuscripcionesService } from '../../importes-suscripciones/importes-suscripciones.service';
import { describirSuscripcion } from '../cobranza-suscripcion.model';
import { CobranzasSuscripcionesService } from '../cobranzas-suscripciones.service';

/**
 * Modificación de una cobranza: beneficiario, suscripción y período, importe y fecha. El recibo y el cierre no cambian.
 * Si el recibo tiene otros períodos, la fecha se aplica a todos y el beneficiario no se puede cambiar.
 */
@Component({
  selector: 'app-cobranza-suscripcion-formulario',
  imports: [ReactiveFormsModule, RouterLink, CampoBeneficiario],
  templateUrl: './cobranza-suscripcion-formulario.html',
})
export class CobranzaSuscripcionFormulario {
  private readonly api = inject(CobranzasSuscripcionesService);
  private readonly cierres = inject(CierresService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ruta = inject(ActivatedRoute).snapshot;

  protected readonly idEdicion = Number(this.ruta.paramMap.get('id'));
  protected readonly volverA = ['/procesos/cobranzas-suscripciones', this.idEdicion];

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearImporte = formatearImporte;
  protected readonly describirSuscripcion = describirSuscripcion;
  protected readonly importes = toSignal(
    inject(ImportesSuscripcionesService).todos().pipe(catchError(() => of<ImporteSuscripcion[]>([]))),
    { initialValue: [] as ImporteSuscripcion[] },
  );

  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** El cierre de la cobranza está cerrado: no se puede modificar. */
  protected readonly bloqueado = signal(false);
  protected readonly idRecibo = signal<number | null>(null);
  /** Cierre de la cobranza. */
  protected readonly cierre = signal<Pick<Cierre, 'idCierre' | 'fechaApertura'> | null>(null);
  /** Motivo por el que no hay un cierre para asignar. */
  protected readonly errorCierre = signal<string | null>(null);

  protected readonly form = this.fb.group({
    idBeneficiario: this.fb.control<number | null>(null, Validators.required),
    textoBeneficiario: [''],
    idImporteSuscripcion: this.fb.control<number | null>(null, Validators.required),
    importe: ['', [Validators.required, validarImportePositivo]],
    fechaCobranza: ['', Validators.required],
  });

  protected readonly beneficiario = new SelectorBeneficiario(
    this.form.controls.idBeneficiario,
    this.form.controls.textoBeneficiario,
    inject(BeneficiariosService),
    () => setTimeout(() => document.getElementById('idImporteSuscripcion')?.focus()),
  );

  constructor() {
    this.api
      .obtener(this.idEdicion)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => {
          this.cargando.set(false);
          if (c.cierreCerrado) {
            this.error.set(`El cierre N.º ${c.idCierre} está cerrado: la cobranza no se puede modificar.`);
            this.bloqueado.set(true);
            return;
          }
          if (c.idCierre !== null) {
            this.cierre.set({ idCierre: c.idCierre, fechaApertura: c.cierreFechaApertura });
          } else {
            this.cargarCierreActivo();
          }

          this.idRecibo.set(c.idRecibo);
          const beneficiarioExiste = c.beneficiarioNroDoc !== null;
          this.beneficiario.inexistente.set(beneficiarioExiste ? null : c.idBeneficiario);
          this.beneficiario.mostrar(beneficiarioExiste ? c.idBeneficiario : null, c.beneficiario, c.beneficiarioNroDoc);
          this.form.patchValue({
            idImporteSuscripcion: c.suscripcion !== null ? c.idImporteSuscripcion : null,
            importe: importeParaEditar(c.importe),
            fechaCobranza: c.fechaCobranza ?? '',
          });
        },
        error: (err) => {
          this.error.set(mensajeDeError(err));
          this.cargando.set(false);
          this.bloqueado.set(true);
        },
      });
  }

  private cargarCierreActivo(): void {
    this.cierres.activo().subscribe({
      next: (c) => this.cierre.set(c),
      error: (err) => this.errorCierre.set(mensajeDeError(err)),
    });
  }

  protected invalido(campo: 'idImporteSuscripcion' | 'importe' | 'fechaCobranza'): boolean {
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
      idBeneficiario: v.idBeneficiario!,
      idImporteSuscripcion: v.idImporteSuscripcion!,
      importe: leerImporte(v.importe)!,
      fechaCobranza: v.fechaCobranza,
    };
    const operacion = this.api.actualizar(this.idEdicion, datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (c) =>
        this.router.navigate(['/procesos/cobranzas-suscripciones', c.idCobranzaSuscripcion], {
          state: { mensaje: 'Los cambios se guardaron correctamente.' },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
