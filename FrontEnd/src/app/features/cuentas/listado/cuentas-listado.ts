import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, debounceTime, distinctUntilChanged, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { Cuenta, describirCuenta } from '../cuenta.model';
import { CuentasService } from '../cuentas.service';

@Component({
  selector: 'app-cuentas-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './cuentas-listado.html',
})
export class CuentasListado {
  private readonly api = inject(CuentasService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly tamanioPagina = 20;
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly grupo = new FormControl('', { nonNullable: true });
  /** Grupos ya usados; se recargan después de una baja. */
  protected readonly grupos = signal<string[]>([]);

  protected readonly orden = new OrdenListado(
    ['nombre', 'grupo'],
    () => ({ campo: 'grupo', descendente: false }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Cuenta> | null>(null);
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
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    this.grupo.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.irAPagina(1));

    this.cargarGrupos();
    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.busqueda.value || this.grupo.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.grupo.setValue('', { emitEvent: false });
    this.irAPagina(1);
  }

  protected async darDeBaja(cuenta: Cuenta): Promise<void> {
    const descripcion = describirCuenta(cuenta);
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja cuenta',
      mensaje: `¿Confirmás la baja de la cuenta ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(cuenta.idCuenta).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja la cuenta ${descripcion}.`);
        this.cargarGrupos();
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargarGrupos(): void {
    this.api
      .grupos()
      .pipe(
        catchError(() => of<string[]>([])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((grupos) => this.grupos.set(grupos));
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const grupo = this.grupo.value;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          grupo: grupo || null,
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
      .listar({ busqueda, grupo, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
