import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, catchError, forkJoin, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFechaHora } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { Cierre } from '../cierre.model';
import { CierresService } from '../cierres.service';

/** Listado de cierres. Permite abrir uno nuevo (cierra el activo) y cerrar el que está abierto. */
@Component({
  selector: 'app-cierres-listado',
  imports: [DialogoConfirmacion, ColumnaOrden],
  templateUrl: './cierres-listado.html',
})
export class CierresListado {
  private readonly api = inject(CierresService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearFechaHora = formatearFechaHora;
  protected readonly formatearImporte = formatearImporte;
  protected readonly tamanioPagina = 20;
  protected readonly orden = new OrdenListado(
    ['numero', 'apertura', 'cierre', 'estado', 'gastos', 'totalGastos', 'cobranzas', 'totalCobranzas', 'detalles'],
    () => ({ campo: 'numero', descendente: true }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Cierre> | null>(null);
  /** Cierre activo; null si no hay ninguno. */
  protected readonly activo = signal<Cierre | null>(null);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly totalPaginas = computed(() => {
    const r = this.resultado();
    return r ? Math.max(1, Math.ceil(r.total / r.tamanioPagina)) : 1;
  });

  constructor() {
    this.irAPagina(1);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargando.set(true);
    this.consulta?.unsubscribe();
    this.consulta = forkJoin({
      resultado: this.api.listar({ ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina }),
      activo: this.api.activo().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ resultado, activo }) => {
          this.resultado.set(resultado);
          this.activo.set(activo);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async abrir(): Promise<void> {
    const activo = this.activo();
    const confirmado = await this.dialogo().abrir({
      titulo: 'Abrir cierre',
      mensaje: activo
        ? `Se va a cerrar el cierre N.º ${activo.idCierre} y no se podrán modificar ni dar de baja sus gastos compartidos, sus cobranzas ni sus detalles de liquidaciones. ¿Confirmás la apertura de uno nuevo?`
        : '¿Confirmás la apertura de un cierre nuevo?',
      textoConfirmar: 'Abrir cierre',
      peligro: activo !== null,
    });
    if (confirmado) {
      this.ejecutar(this.api.abrir(), (c) => `Se abrió el cierre N.º ${c.idCierre}.`);
    }
  }

  protected async cerrar(cierre: Cierre): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Cerrar cierre',
      mensaje: `¿Confirmás el cierre N.º ${cierre.idCierre}? No se puede volver a abrir. Hasta que abras otro no se van a poder cargar gastos compartidos, cobranzas ni detalles de liquidaciones.`,
      textoConfirmar: 'Cerrar',
      peligro: true,
    });
    if (confirmado) {
      this.ejecutar(this.api.cerrar(cierre.idCierre), (c) => `Se cerró el cierre N.º ${c.idCierre}.`);
    }
  }

  private ejecutar(operacion: Observable<Cierre>, describir: (cierre: Cierre) => string): void {
    this.guardando.set(true);
    this.mensaje.set(null);
    this.error.set(null);
    operacion.subscribe({
      next: (c) => {
        this.mensaje.set(describir(c));
        this.guardando.set(false);
        this.irAPagina(1);
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}
