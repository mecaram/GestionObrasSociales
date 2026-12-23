import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { describirPersona } from '../../familiares/familiar.model';
import { SUSCRIPCIONES, describirPeriodo } from '../../importes-suscripciones/importe-suscripcion.model';
import { ImportesSuscripcionesService } from '../../importes-suscripciones/importes-suscripciones.service';
import { CobranzaSuscripcion, describirSuscripcion } from '../cobranza-suscripcion.model';
import { CobranzasSuscripcionesService } from '../cobranzas-suscripciones.service';

@Component({
  selector: 'app-cobranzas-suscripciones-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './cobranzas-suscripciones-listado.html',
})
export class CobranzasSuscripcionesListado {
  private readonly api = inject(CobranzasSuscripcionesService);
  private readonly importesApi = inject(ImportesSuscripcionesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly suscripciones = SUSCRIPCIONES;
  protected readonly tamanioPagina = 20;
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly suscripcion = new FormControl('', { nonNullable: true });
  protected readonly anio = new FormControl('', { nonNullable: true });
  protected readonly recibo = new FormControl<number | null>(null);
  /** Años de los períodos que tienen importe de suscripción. */
  protected readonly anios = signal<number[]>([]);

  protected readonly orden = new OrdenListado(
    ['recibo', 'fecha', 'beneficiario', 'suscripcion', 'periodo', 'importe'],
    () => ({ campo: 'fecha', descendente: true }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<CobranzaSuscripcion> | null>(null);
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
    this.suscripcion.setValue(parametros.get('suscripcion') ?? '', { emitEvent: false });
    this.anio.setValue(parametros.get('anio') ?? '', { emitEvent: false });
    this.recibo.setValue(Number(parametros.get('recibo')) || null, { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    this.recibo.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    this.suscripcion.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));
    this.anio.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));

    this.cargarAnios();
    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.busqueda.value || this.suscripcion.value || this.anio.value || this.recibo.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.suscripcion.setValue('', { emitEvent: false });
    this.anio.setValue('', { emitEvent: false });
    this.recibo.setValue(null, { emitEvent: false });
    this.irAPagina(1);
  }

  protected descripcion(c: CobranzaSuscripcion): string {
    return `${describirSuscripcion(c)} de ${describirPersona(c.idBeneficiario, c.beneficiario, c.beneficiarioNroDoc)}`;
  }

  protected async darDeBaja(cobranza: CobranzaSuscripcion): Promise<void> {
    const descripcion = this.descripcion(cobranza);
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja cobranza',
      mensaje: `¿Confirmás la baja de la cobranza de ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(cobranza.idCobranzaSuscripcion).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja la cobranza de ${descripcion}.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargarAnios(): void {
    this.importesApi
      .anios()
      .pipe(
        catchError(() => of<number[]>([])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((anios) => this.anios.set(anios));
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const suscripcion = this.suscripcion.value;
    const anio = Number(this.anio.value) || null;
    const recibo = this.recibo.value || null;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          suscripcion: suscripcion || null,
          anio,
          recibo,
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
      .listar({ busqueda, suscripcion, anio, recibo, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
