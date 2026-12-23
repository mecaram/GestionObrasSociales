import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, debounceTime, distinctUntilChanged, merge, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearUnidades } from '../../../shared/importes';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { GrupoResumen } from '../../grupos/grupo.model';
import { GruposService } from '../../grupos/grupos.service';
import { Practica, TIPOS_PRACTICA, descripcionTipoPractica } from '../practica.model';
import { NomencladorService } from '../nomenclador.service';

@Component({
  selector: 'app-nomenclador-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './nomenclador-listado.html',
})
export class NomencladorListado {
  private readonly api = inject(NomencladorService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly formatearUnidades = formatearUnidades;
  protected readonly tiposPractica = TIPOS_PRACTICA;
  protected readonly descripcionTipoPractica = descripcionTipoPractica;
  protected readonly tamanioPagina = 20;
  protected readonly grupos = toSignal(inject(GruposService).todos().pipe(catchError(() => of<GrupoResumen[]>([]))), {
    initialValue: [] as GrupoResumen[],
  });

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly grupo = new FormControl('', { nonNullable: true });
  protected readonly tipoPractica = new FormControl('', { nonNullable: true });
  protected readonly soloRepetidos = new FormControl(false, { nonNullable: true });

  /** Con el filtro de repetidos el orden predeterminado es por nombre, para que queden juntos. */
  private readonly verRepetidos = signal(false);
  protected readonly orden = new OrdenListado(
    ['codigo', 'nombre', 'tipo', 'grupo', 'honorarios', 'gastos'],
    () => ({ campo: this.verRepetidos() ? 'nombre' : 'codigo', descendente: false }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Practica> | null>(null);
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
    this.grupo.setValue(parametros.get('grupo') ?? '', { emitEvent: false });
    this.tipoPractica.setValue(parametros.get('tipo') ?? '', { emitEvent: false });
    this.soloRepetidos.setValue(parametros.get('repetidos') === 'true', { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    merge(this.grupo.valueChanges, this.tipoPractica.valueChanges, this.soloRepetidos.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));

    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.busqueda.value || this.grupo.value || this.tipoPractica.value || this.soloRepetidos.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.grupo.setValue('', { emitEvent: false });
    this.tipoPractica.setValue('', { emitEvent: false });
    this.soloRepetidos.setValue(false, { emitEvent: false });
    this.irAPagina(1);
  }

  protected async darDeBaja(practica: Practica): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja práctica',
      mensaje: `¿Confirmás la baja de la práctica ${practica.codigo ?? ''} ${practica.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(practica.idPractica).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja la práctica ${practica.codigo ?? ''} ${practica.nombre ?? ''}.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const idGrupo = Number(this.grupo.value) || null;
    const tipoPractica = this.tipoPractica.value || null;
    const soloRepetidos = this.soloRepetidos.value;
    this.verRepetidos.set(soloRepetidos);
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          grupo: idGrupo,
          tipo: tipoPractica,
          repetidos: soloRepetidos || null,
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
      .listar({ busqueda, idGrupo, tipoPractica, soloRepetidos, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
