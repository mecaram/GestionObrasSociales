import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, debounceTime, distinctUntilChanged, merge, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { Liquidacion, Prestador, nombrePeriodo } from '../liquidacion.model';
import { LiquidacionesService } from '../liquidaciones.service';

@Component({
  selector: 'app-liquidaciones-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './liquidaciones-listado.html',
})
export class LiquidacionesListado {
  private readonly api = inject(LiquidacionesService);
  protected readonly urlExcel = (idLiquidacion: number) => this.api.urlExcel(idLiquidacion);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearImporte = formatearImporte;
  protected readonly nombrePeriodo = nombrePeriodo;
  protected readonly tamanioPagina = 20;
  protected readonly anios = toSignal(this.api.anios().pipe(catchError(() => of<number[]>([]))), {
    initialValue: [] as number[],
  });
  protected readonly prestadores = toSignal(this.api.prestadores().pipe(catchError(() => of<Prestador[]>([]))), {
    initialValue: [] as Prestador[],
  });

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly anio = new FormControl('', { nonNullable: true });
  protected readonly prestador = new FormControl('', { nonNullable: true });

  protected readonly orden = new OrdenListado(
    ['periodo', 'titulo', 'prestador', 'fecha', 'renglones', 'total'],
    () => ({ campo: 'periodo', descendente: true }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Liquidacion> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly totalPaginas = computed(() => {
    const r = this.resultado();
    return r ? Math.max(1, Math.ceil(r.total / r.tamanioPagina)) : 1;
  });
  protected readonly desde = computed(() => {
    const r = this.resultado();
    return r && r.total > 0 ? (r.pagina - 1) * r.tamanioPagina + 1 : 0;
  });
  protected readonly hasta = computed(() => {
    const r = this.resultado();
    return r ? (r.pagina - 1) * r.tamanioPagina + r.elementos.length : 0;
  });

  constructor() {
    // Restaura los filtros desde la URL (por ejemplo, al volver desde el detalle).
    const parametros = this.route.snapshot.queryParamMap;
    this.busqueda.setValue(parametros.get('busqueda') ?? '', { emitEvent: false });
    this.anio.setValue(parametros.get('anio') ?? '', { emitEvent: false });
    this.prestador.setValue(parametros.get('prestador') ?? '', { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    merge(this.anio.valueChanges, this.prestador.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));

    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.busqueda.value || this.anio.value || this.prestador.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.anio.setValue('', { emitEvent: false });
    this.prestador.setValue('', { emitEvent: false });
    this.irAPagina(1);
  }

  protected async darDeBaja(liquidacion: Liquidacion): Promise<void> {
    const renglones = liquidacion.cantidadRenglones;
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja liquidación',
      mensaje:
        `¿Confirmás la baja de la liquidación ${liquidacion.titulo ?? ''}` +
        (renglones > 0 ? ` con sus ${renglones} renglones` : '') +
        '? Esta acción no se puede deshacer.',
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(liquidacion.idLiquidacion).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja la liquidación ${liquidacion.titulo ?? ''}.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const anio = Number(this.anio.value) || null;
    const idPrestador = Number(this.prestador.value) || null;
    const pagina = this.pagina();

    if (actualizarUrl) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          anio,
          prestador: idPrestador,
          ...this.orden.parametrosUrl(),
          pagina: pagina > 1 ? pagina : null,
        },
        replaceUrl: true,
        state: {},
      });
    }

    this.cargando.set(true);
    this.consulta?.unsubscribe();
    this.consulta = this.api
      .listar({ busqueda, anio, idPrestador, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => {
          if (resultado.elementos.length === 0 && resultado.total > 0 && pagina > 1) {
            this.irAPagina(Math.ceil(resultado.total / resultado.tamanioPagina));
            return;
          }
          this.resultado.set(resultado);
          this.error.set(null);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }
}
