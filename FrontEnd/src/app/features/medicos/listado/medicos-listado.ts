import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, debounceTime, distinctUntilChanged, merge, of } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Pagina } from '../../../shared/pagina';
import { Medico } from '../medico.model';
import { MedicosService } from '../medicos.service';

@Component({
  selector: 'app-medicos-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion],
  templateUrl: './medicos-listado.html',
})
export class MedicosListado {
  private readonly api = inject(MedicosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly tamanioPagina = 20;
  protected readonly especialidades = toSignal(this.api.especialidades().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly categorias = toSignal(this.api.categorias().pipe(catchError(() => of([]))), { initialValue: [] });

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly especialidad = new FormControl('', { nonNullable: true });
  protected readonly categoria = new FormControl('', { nonNullable: true });

  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Medico> | null>(null);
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
    this.especialidad.setValue(parametros.get('especialidad') ?? '', { emitEvent: false });
    this.categoria.setValue(parametros.get('categoria') ?? '', { emitEvent: false });
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    merge(this.especialidad.valueChanges, this.categoria.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));

    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(this.busqueda.value || this.especialidad.value || this.categoria.value);
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.especialidad.setValue('', { emitEvent: false });
    this.categoria.setValue('', { emitEvent: false });
    this.irAPagina(1);
  }

  protected async darDeBaja(medico: Medico): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja médico',
      mensaje: `¿Confirmás la baja de ${medico.nombre ?? 'este médico'}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(medico.idMedico).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja a ${medico.nombre ?? 'el médico'}.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const idEspecialidad = Number(this.especialidad.value) || null;
    const idCategoria = this.categoria.value || null;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          especialidad: idEspecialidad,
          categoria: idCategoria,
          pagina: pagina > 1 ? pagina : null,
        },
        replaceUrl: true,
        state: {},
      });
    }

    this.cargando.set(true);
    this.consulta?.unsubscribe();
    this.consulta = this.api
      .listar({ busqueda, idEspecialidad, idCategoria, pagina, tamanioPagina: this.tamanioPagina })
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
