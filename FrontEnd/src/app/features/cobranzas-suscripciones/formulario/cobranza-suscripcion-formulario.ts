import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha, hoy } from '../../../shared/fechas';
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
 * Alta y modificación de una cobranza: beneficiario, suscripción y período (de Importes de suscripciones),
 * importe y fecha. En un alta propone la fecha de hoy y, al elegir la suscripción, su importe.
 * El cierre activo solo se muestra: lo asigna la API.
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

  /** Código de la cobranza en edición; null en un alta. */
  protected readonly idEdicion = this.ruta.paramMap.has('id') ? Number(this.ruta.paramMap.get('id')) : null;
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion
    ? ['/procesos/cobranzas-suscripciones', this.idEdicion]
    : ['/procesos/cobranzas-suscripciones'];

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearImporte = formatearImporte;
  protected readonly describirSuscripcion = describirSuscripcion;
  protected readonly importes = toSignal(
    inject(ImportesSuscripcionesService).todos().pipe(catchError(() => of<ImporteSuscripcion[]>([]))),
    { initialValue: [] as ImporteSuscripcion[] },
  );

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** El cierre de la cobranza está cerrado: no se puede modificar. */
  protected readonly bloqueado = signal(false);
  /** Cierre de la cobranza: el activo en un alta, el que ya tiene en una modificación. */
  protected readonly cierre = signal<Pick<Cierre, 'idCierre' | 'fechaApertura'> | null>(null);
  /** Motivo por el que no hay un cierre para asignar. */
  protected readonly errorCierre = signal<string | null>(null);

  protected readonly form = this.fb.group({
    idBeneficiario: this.fb.control<number | null>(null, Validators.required),
    textoBeneficiario: [''],
    idImporteSuscripcion: this.fb.control<number | null>(null, Validators.required),
    importe: ['', [Validators.required, validarImportePositivo]],
    fechaCobranza: [hoy(), Validators.required],
  });

  protected readonly beneficiario = new SelectorBeneficiario(
    this.form.controls.idBeneficiario,
    this.form.controls.textoBeneficiario,
    inject(BeneficiariosService),
    () => setTimeout(() => document.getElementById('idImporteSuscripcion')?.focus()),
  );

  constructor() {
    if (this.idEdicion !== null) {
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
    } else {
      this.cargarCierreActivo();
      this.form.controls.idImporteSuscripcion.valueChanges
        .pipe(takeUntilDestroyed())
        .subscribe((id) => this.proponerImporte(id));
    }
  }

  private cargarCierreActivo(): void {
    this.cierres.activo().subscribe({
      next: (c) => this.cierre.set(c),
      error: (err) => this.errorCierre.set(mensajeDeError(err)),
    });
  }

  /** Propone el importe de la suscripción elegida, salvo que el usuario ya haya escrito otro. */
  private proponerImporte(id: number | null): void {
    const importe = this.form.controls.importe;
    if (importe.dirty && importe.value.trim()) {
      return;
    }
    importe.reset(importeParaEditar(this.importes().find((i) => i.idImporteSuscripcion === id)?.importe));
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
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (c) =>
        this.router.navigate(['/procesos/cobranzas-suscripciones', c.idCobranzaSuscripcion], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'La cobranza se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
