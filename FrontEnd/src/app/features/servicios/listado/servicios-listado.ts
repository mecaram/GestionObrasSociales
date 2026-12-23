import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, debounceTime, distinctUntilChanged, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { Consultorio } from '../../consultorios/consultorio.model';
import { ConsultoriosService } from '../../consultorios/consultorios.service';
import { Servicio, describirConsultorio } from '../servicio.model';
import { ServiciosService } from '../servicios.service';

@Component({
  selector: 'app-servicios-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './servicios-listado.html',
})
export class ServiciosListado {
  private readonly api = inject(ServiciosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly describirConsultorio = describirConsultorio;
  protected readonly tamanioPagina = 20;
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly consultorio = new FormControl('', { nonNullable: true });

  protected readonly consultorios = toSignal(
    inject(ConsultoriosService).todos().pipe(catchError(() => of<Consultorio[]>([]))),
    { initialValue: [] as Consultorio[] },
  );

  protected readonly orden = new OrdenListado(
    ['nombre', 'consultorio', 'importe', 'cantidad', 'total', 'actualizacion'],
    () => ({ campo: 'nombre', descendente: false }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Servicio> | null>(null);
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
    this.consultorio.setValue(parametros.get('consultorio') ?? '', { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    this.consultorio.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));

    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.busqueda.value || this.consultorio.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.consultorio.setValue('', { emitEvent: false });
    this.irAPagina(1);
  }

  protected async darDeBaja(servicio: Servicio): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja servicio',
      mensaje: `¿Confirmás la baja del servicio ${servicio.servicio ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(servicio.idServicio).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja el servicio ${servicio.servicio ?? ''}.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const idConsultorio = Number(this.consultorio.value) || null;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          consultorio: idConsultorio,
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
      .listar({ busqueda, idConsultorio, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
