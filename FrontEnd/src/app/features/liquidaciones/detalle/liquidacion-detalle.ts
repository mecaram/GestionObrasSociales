import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, debounceTime, distinctUntilChanged, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { MedicoResumen } from '../../medicos/medico.model';
import { MedicosService } from '../../medicos/medicos.service';
import { MetodoPago } from '../../metodos-de-pago/metodo-pago.model';
import { CampoOrden, ORDEN_INICIAL, Orden, ordenarRenglones } from './orden-renglones';
import { MetodosPagoService } from '../../metodos-de-pago/metodos-de-pago.service';
import { Liquidacion, Renglon, descripcionTipoPrestacion, nombrePeriodo } from '../liquidacion.model';
import { LiquidacionesService } from '../liquidaciones.service';
import { RenglonFormulario } from '../renglon/renglon-formulario';

/** Panel abierto: 'nuevo' para un alta, o el renglón que se modifica. */
type Panel = 'nuevo' | Renglon | null;

@Component({
  selector: 'app-liquidacion-detalle',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, RenglonFormulario],
  templateUrl: './liquidacion-detalle.html',
})
export class LiquidacionDetalle {
  private readonly api = inject(LiquidacionesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consultaRenglones?: Subscription;

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearImporte = formatearImporte;
  protected readonly nombrePeriodo = nombrePeriodo;
  protected readonly descripcionTipoPrestacion = descripcionTipoPrestacion;
  protected readonly idLiquidacion = Number(inject(ActivatedRoute).snapshot.paramMap.get('idLiquidacion'));

  protected readonly liquidacion = signal<Liquidacion | null>(null);
  protected readonly urlExcel = () => this.api.urlExcel(this.idLiquidacion);
  /** Renglón recién modificado con importe reintegrado: se ofrece su orden de pago junto al mensaje. */
  protected readonly ordenDisponible = signal<Renglon | null>(null);
  protected readonly urlOrdenPago = (renglon: Renglon) => this.api.urlOrdenPago(this.idLiquidacion, renglon.idRenglon);
  protected readonly renglones = signal<Renglon[]>([]);
  protected readonly orden = signal<Orden>(ORDEN_INICIAL);
  protected readonly renglonesOrdenados = computed(() => ordenarRenglones(this.renglones(), this.orden()));
  protected readonly cargando = signal(true);
  protected readonly cargandoRenglones = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);
  protected readonly panel = signal<Panel>(null);
  /** Último detalle cargado en la liquidación (el de número más alto): base para el próximo alta. */
  protected readonly ultimoCargado = signal<Renglon | null>(null);
  protected readonly busqueda = new FormControl('', { nonNullable: true });

  protected readonly medicos = toSignal(inject(MedicosService).todos().pipe(catchError(() => of<MedicoResumen[]>([]))), {
    initialValue: [] as MedicoResumen[],
  });

  protected readonly metodosPago = toSignal(
    inject(MetodosPagoService).todos().pipe(catchError(() => of<MetodoPago[]>([]))),
    { initialValue: [] as MetodoPago[] },
  );

  constructor() {
    this.cargarLiquidacion(true);
    this.cargarRenglones();
    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.cargarRenglones());
  }

  protected subtotalBusqueda(): number {
    return this.renglones().reduce((suma, r) => suma + r.importe, 0);
  }

  protected esPanelDe(renglon: Renglon): boolean {
    const p = this.panel();
    return p !== null && p !== 'nuevo' && p.idRenglon === renglon.idRenglon;
  }

  protected renglonEnEdicion(): Renglon | null {
    const p = this.panel();
    return p === null || p === 'nuevo' ? null : p;
  }

  protected abrirAlta(): void {
    this.mensaje.set(null);
    this.ordenDisponible.set(null);
    this.panel.set('nuevo');
  }

  protected abrirEdicion(renglon: Renglon): void {
    this.mensaje.set(null);
    this.ordenDisponible.set(null);
    this.panel.set(renglon);
  }


  /** Clic en un título: ordena por esa columna, o invierte el sentido si ya estaba ordenada por ella. */
  protected ordenarPor(campo: CampoOrden): void {
    this.orden.update((o) => (o.campo === campo ? { campo, ascendente: !o.ascendente } : { campo, ascendente: true }));
  }

  protected sentidoOrden(campo: CampoOrden): 'ascending' | 'descending' | null {
    const o = this.orden();
    return o.campo === campo ? (o.ascendente ? 'ascending' : 'descending') : null;
  }
  protected alGuardar(renglon: Renglon): void {
    if (renglon.idRenglon >= (this.ultimoCargado()?.idRenglon ?? 0)) {
      this.ultimoCargado.set(renglon);
    }
    if (this.panel() !== 'nuevo') {
      this.panel.set(null);
      this.mensaje.set(`Se modificó el detalle de ${renglon.beneficiario ?? renglon.nroDoc ?? ''}.`);
      this.ordenDisponible.set(renglon.reintegrado ? renglon : null);
    }
    this.cargarLiquidacion();
    this.cargarRenglones();
  }

  protected async eliminarRenglon(renglon: Renglon): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Eliminar detalle',
      mensaje: `¿Eliminás la práctica ${renglon.idCodigo ?? ''} ${renglon.practica ?? ''} de ${renglon.beneficiario ?? ''} (${formatearImporte(renglon.importe)})?`,
      textoConfirmar: 'Eliminar',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.ordenDisponible.set(null);
    this.error.set(null);
    this.api.eliminarRenglon(this.idLiquidacion, renglon.idRenglon).subscribe({
      next: () => {
        if (this.esPanelDe(renglon)) {
          this.panel.set(null);
        }
        this.mensaje.set(`Se eliminó el detalle de ${renglon.beneficiario ?? renglon.nroDoc ?? ''}.`);
        this.cargarLiquidacion();
        this.cargarRenglones();
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected async darDeBaja(): Promise<void> {
    const l = this.liquidacion();
    if (!l) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja liquidación',
      mensaje:
        `¿Confirmás la baja de la liquidación ${l.titulo ?? ''}` +
        (l.cantidadRenglones > 0 ? ` con sus ${l.cantidadRenglones} renglones` : '') +
        '? Esta acción no se puede deshacer.',
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.ordenDisponible.set(null);
    this.error.set(null);
    this.api.eliminar(l.idLiquidacion).subscribe({
      next: () =>
        this.router.navigate(['/procesos/liquidaciones'], {
          state: { mensaje: `Se dio de baja la liquidación ${l.titulo ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }

  private cargarLiquidacion(inicial = false): void {
    this.api
      .obtener(this.idLiquidacion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (l) => {
          this.liquidacion.set(l);
          this.cargando.set(false);
        },
        error: (e) => {
          if (inicial || !this.liquidacion()) {
            this.error.set(mensajeDeError(e));
          }
          this.cargando.set(false);
        },
      });
  }

  private cargarRenglones(): void {
    this.cargandoRenglones.set(true);
    this.consultaRenglones?.unsubscribe();
    this.consultaRenglones = this.api
      .renglones(this.idLiquidacion, this.busqueda.value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.renglones.set(r);
          // Solo sin búsqueda la lista está completa y el de número más alto es el último cargado.
          if (!this.busqueda.value.trim()) {
            this.ultimoCargado.set(r.reduce<Renglon | null>((ultimo, x) => (!ultimo || x.idRenglon > ultimo.idRenglon ? x : ultimo), null));
          }
          this.cargandoRenglones.set(false);
        },
        error: () => {
          this.renglones.set([]);
          this.cargandoRenglones.set(false);
        },
      });
  }
}
