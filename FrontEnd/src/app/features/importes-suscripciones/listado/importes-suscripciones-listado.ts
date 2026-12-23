import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte } from '../../../shared/importes';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { ImporteSuscripcion, SUSCRIPCIONES, describirPeriodo } from '../importe-suscripcion.model';
import { ImportesSuscripcionesService } from '../importes-suscripciones.service';

@Component({
  selector: 'app-importes-suscripciones-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './importes-suscripciones-listado.html',
})
export class ImportesSuscripcionesListado {
  private readonly api = inject(ImportesSuscripcionesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearImporte = formatearImporte;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly suscripciones = SUSCRIPCIONES;
  protected readonly tamanioPagina = 20;
  protected readonly suscripcion = new FormControl('', { nonNullable: true });
  protected readonly anio = new FormControl('', { nonNullable: true });
  /** Años con importes; se recargan después de una baja. */
  protected readonly anios = signal<number[]>([]);

  protected readonly orden = new OrdenListado(
    ['periodo', 'suscripcion', 'importe'],
    () => ({ campo: 'periodo', descendente: true }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<ImporteSuscripcion> | null>(null);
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
    this.suscripcion.setValue(parametros.get('suscripcion') ?? '', { emitEvent: false });
    this.anio.setValue(parametros.get('anio') ?? '', { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.suscripcion.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));
    this.anio.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));

    this.cargarAnios();
    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.suscripcion.value || this.anio.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.suscripcion.setValue('', { emitEvent: false });
    this.anio.setValue('', { emitEvent: false });
    this.irAPagina(1);
  }

  protected descripcion(i: ImporteSuscripcion): string {
    return `${i.suscripcionDescripcion ?? ''} ${describirPeriodo(i.periodoMes, i.periodoAnio)}`;
  }

  protected async darDeBaja(importe: ImporteSuscripcion): Promise<void> {
    const descripcion = this.descripcion(importe);
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja importe de suscripción',
      mensaje: `¿Confirmás la baja del importe de ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(importe.idImporteSuscripcion).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja el importe de ${descripcion}.`);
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
    const suscripcion = this.suscripcion.value;
    const anio = Number(this.anio.value) || null;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          suscripcion: suscripcion || null,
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
      .listar({ suscripcion, anio, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
