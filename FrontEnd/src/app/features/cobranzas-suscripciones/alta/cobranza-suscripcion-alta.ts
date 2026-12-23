import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha, hoy } from '../../../shared/fechas';
import { formatearImporte, importeParaEditar, leerImporte } from '../../../shared/importes';
import { BeneficiariosService } from '../../beneficiarios/beneficiarios.service';
import { CampoBeneficiario } from '../../beneficiarios/campo-beneficiario/campo-beneficiario';
import { SelectorBeneficiario } from '../../beneficiarios/campo-beneficiario/selector-beneficiario';
import { Cierre } from '../../cierres/cierre.model';
import { CierresService } from '../../cierres/cierres.service';
import { ImporteSuscripcion, SUSCRIPCIONES, describirPeriodo } from '../../importes-suscripciones/importe-suscripcion.model';
import { describirSuscripcion } from '../cobranza-suscripcion.model';
import { CobranzasSuscripcionesService } from '../cobranzas-suscripciones.service';

/** Período pendiente que se puede marcar para cobrar. */
interface FilaPendiente {
  importe: ImporteSuscripcion;
  marcada: boolean;
  /** Importe a cobrar, tal como se escribe; se propone el de la suscripción. */
  texto: string;
}

/** Mismo tope que controla la API. */
const MAX_PERIODOS = 60;

/** Mes y año como un solo número, para comparar períodos. */
const claveDe = (i: ImporteSuscripcion) => (i.periodoAnio ?? 0) * 12 + (i.periodoMes ?? 0);

/**
 * Alta de una cobranza: se elige el beneficiario y se marcan, uno por uno o por rango, los períodos que paga.
 * Todos se guardan juntos con el mismo número de recibo, que genera la API igual que el cierre.
 */
@Component({
  selector: 'app-cobranza-suscripcion-alta',
  imports: [ReactiveFormsModule, RouterLink, CampoBeneficiario],
  templateUrl: './cobranza-suscripcion-alta.html',
})
export class CobranzaSuscripcionAlta {
  private readonly api = inject(CobranzasSuscripcionesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearImporte = formatearImporte;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly describirSuscripcion = describirSuscripcion;
  protected readonly suscripciones = SUSCRIPCIONES;
  protected readonly maxPeriodos = MAX_PERIODOS;

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Se intentó guardar: muestra lo que falta en los períodos. */
  protected readonly intentado = signal(false);
  protected readonly cierre = signal<Pick<Cierre, 'idCierre' | 'fechaApertura'> | null>(null);
  protected readonly errorCierre = signal<string | null>(null);

  /** Períodos pendientes del beneficiario elegido; null si todavía no se eligió o se están cargando. */
  protected readonly filas = signal<FilaPendiente[] | null>(null);
  protected readonly marcadas = computed(() => (this.filas() ?? []).filter((f) => f.marcada));
  protected readonly total = computed(() =>
    this.marcadas().reduce((suma, f) => suma + (this.importeInvalido(f) ? 0 : leerImporte(f.texto)!), 0),
  );
  /** Períodos distintos para elegir el rango. */
  protected readonly periodos = computed(() => {
    const porClave = new Map((this.filas() ?? []).map((f) => [claveDe(f.importe), f.importe]));
    return [...porClave].map(([clave, i]) => ({ clave, texto: describirPeriodo(i.periodoMes, i.periodoAnio) }));
  });

  protected readonly rango = this.fb.group({ suscripcion: [''], desde: [0], hasta: [0] });
  protected readonly form = this.fb.group({
    idBeneficiario: this.fb.control<number | null>(null, Validators.required),
    textoBeneficiario: [''],
    fechaCobranza: [hoy(), Validators.required],
  });

  protected readonly beneficiario = new SelectorBeneficiario(
    this.form.controls.idBeneficiario,
    this.form.controls.textoBeneficiario,
    inject(BeneficiariosService),
    () => undefined,
  );

  constructor() {
    inject(CierresService)
      .activo()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => this.cierre.set(c),
        error: (err) => this.errorCierre.set(mensajeDeError(err)),
      });

    this.form.controls.idBeneficiario.valueChanges
      .pipe(
        switchMap((id) => {
          this.filas.set(null);
          this.intentado.set(false);
          this.error.set(null);
          return id === null
            ? of(null)
            : this.api.pendientes(id).pipe(
                catchError((err) => {
                  this.error.set(mensajeDeError(err));
                  return of(null);
                }),
              );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((pendientes) => this.mostrar(pendientes));
  }

  private mostrar(pendientes: ImporteSuscripcion[] | null): void {
    this.filas.set(pendientes?.map((importe) => ({ importe, marcada: false, texto: importeParaEditar(importe.importe) })) ?? null);
    const periodos = this.periodos();
    this.rango.setValue({ suscripcion: '', desde: periodos[0]?.clave ?? 0, hasta: periodos.at(-1)?.clave ?? 0 });
  }

  protected marcar(fila: FilaPendiente, marcada: boolean): void {
    this.cambiar((f) => (f.importe === fila.importe ? { ...f, marcada } : f));
  }

  protected escribirImporte(fila: FilaPendiente, texto: string): void {
    this.cambiar((f) => (f.importe === fila.importe ? { ...f, texto } : f));
  }

  /** Marca los pendientes del rango (y la suscripción, si se eligió una), sin desmarcar los que ya estaban. */
  protected marcarRango(): void {
    const { suscripcion, desde, hasta } = this.rango.getRawValue();
    this.cambiar((f) => {
      const clave = claveDe(f.importe);
      const incluida = clave >= desde && clave <= hasta && (!suscripcion || f.importe.suscripcion === suscripcion);
      return incluida ? { ...f, marcada: true } : f;
    });
  }

  protected desmarcarTodos(): void {
    this.cambiar((f) => ({ ...f, marcada: false }));
  }

  private cambiar(cambio: (f: FilaPendiente) => FilaPendiente): void {
    this.filas.update((filas) => filas?.map(cambio) ?? null);
  }

  protected importeInvalido(f: FilaPendiente): boolean {
    const valor = leerImporte(f.texto);
    return valor === null || Number.isNaN(valor) || valor <= 0;
  }

  protected guardar(): void {
    this.intentado.set(true);
    const marcadas = this.marcadas();
    if (this.form.invalid || marcadas.length === 0 || marcadas.length > MAX_PERIODOS || marcadas.some((f) => this.importeInvalido(f))) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.error.set(null);
    this.api
      .crear({
        idBeneficiario: v.idBeneficiario!,
        fechaCobranza: v.fechaCobranza,
        periodos: marcadas.map((f) => ({
          idImporteSuscripcion: f.importe.idImporteSuscripcion,
          importe: leerImporte(f.texto)!,
        })),
      })
      .subscribe({
        next: (creadas) => {
          const total = creadas.reduce((suma, c) => suma + (c.importe ?? 0), 0);
          const cantidad = creadas.length === 1 ? '1 período' : `${creadas.length} períodos`;
          this.router.navigate(['/procesos/cobranzas-suscripciones', creadas[0].idCobranzaSuscripcion], {
            state: { mensaje: `Se generó el recibo N.º ${creadas[0].idRecibo}: ${cantidad} por ${formatearImporte(total)}.` },
          });
        },
        error: (err) => {
          this.error.set(mensajeDeError(err));
          this.guardando.set(false);
        },
      });
  }
}
