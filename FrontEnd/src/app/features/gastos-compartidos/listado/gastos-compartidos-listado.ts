import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { Consultorio } from '../../consultorios/consultorio.model';
import { ConsultoriosService } from '../../consultorios/consultorios.service';
import { describirPeriodo } from '../../importes-suscripciones/importe-suscripcion.model';
import { describirConsultorio } from '../../servicios/servicio.model';
import { GastoCompartido } from '../gasto-compartido.model';
import { GastosCompartidosService } from '../gastos-compartidos.service';

@Component({
  selector: 'app-gastos-compartidos-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './gastos-compartidos-listado.html',
})
export class GastosCompartidosListado {
  private readonly api = inject(GastosCompartidosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly describirConsultorio = describirConsultorio;
  protected readonly consultorios = toSignal(
    inject(ConsultoriosService).todos().pipe(catchError(() => of<Consultorio[]>([]))),
    { initialValue: [] as Consultorio[] },
  );
  protected readonly tamanioPagina = 20;
  protected readonly consultorio = new FormControl('', { nonNullable: true });
  protected readonly anio = new FormControl('', { nonNullable: true });
  /** Años con gastos; se recargan después de una baja. */
  protected readonly anios = signal<number[]>([]);

  protected readonly orden = new OrdenListado(
    ['periodo', 'consultorio', 'fechaCobranza', 'metodoPago', 'importe'],
    () => ({ campo: 'periodo', descendente: true }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<GastoCompartido> | null>(null);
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
    this.consultorio.setValue(parametros.get('consultorio') ?? '', { emitEvent: false });
    this.anio.setValue(parametros.get('anio') ?? '', { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.consultorio.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));
    this.anio.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));

    this.cargarAnios();
    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.consultorio.value || this.anio.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.consultorio.setValue('', { emitEvent: false });
    this.anio.setValue('', { emitEvent: false });
    this.irAPagina(1);
  }

  protected descripcion(g: GastoCompartido): string {
    return `${describirConsultorio(g)} ${describirPeriodo(g.periodoMes, g.periodoAnio)}`;
  }

  protected async darDeBaja(gasto: GastoCompartido): Promise<void> {
    const descripcion = this.descripcion(gasto);
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja gasto compartido',
      mensaje: `¿Confirmás la baja del gasto compartido de ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(gasto.idGastoCompartido).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja el gasto compartido de ${descripcion}.`);
        this.cargarAnios();
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargarAnios(): void {
    this.api
      .anios()
      .pipe(
        catchError(() => of<number[]>([])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((anios) => this.anios.set(anios));
  }

  private cargar(actualizarUrl = true): void {
    const idConsultorio = Number(this.consultorio.value) || null;
    const anio = Number(this.anio.value) || null;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          consultorio: idConsultorio,
          anio,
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
      .listar({ idConsultorio, anio, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => {
          // Página fuera de rango (por ejemplo, desde una URL vieja): ir a la última.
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
