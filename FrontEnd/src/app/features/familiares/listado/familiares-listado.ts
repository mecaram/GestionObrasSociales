import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { BeneficiariosService } from '../../beneficiarios/beneficiarios.service';
import { Familiar, describirPersona } from '../familiar.model';
import { FamiliaresService } from '../familiares.service';

/**
 * Listado de familiares. Con ?idBeneficiario=… (desde la consulta de un beneficiario) muestra solo
 * los familiares de ese beneficiario.
 */
@Component({
  selector: 'app-familiares-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './familiares-listado.html',
})
export class FamiliaresListado {
  private readonly api = inject(FamiliaresService);
  private readonly beneficiarios = inject(BeneficiariosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly describirPersona = describirPersona;
  protected readonly tamanioPagina = 20;
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  /** Beneficiario por el que se filtra (desde la URL) y su nombre para mostrarlo. */
  protected readonly idBeneficiario = signal<number | null>(null);
  protected readonly nombreBeneficiario = signal<string | null>(null);

  protected readonly orden = new OrdenListado(
    ['beneficiario', 'familiar', 'parentesco'],
    () => ({ campo: 'beneficiario', descendente: false }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Familiar> | null>(null);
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
    const parametros = this.route.snapshot.queryParamMap;
    this.busqueda.setValue(parametros.get('busqueda') ?? '', { emitEvent: false });
    this.idBeneficiario.set(Number(parametros.get('idBeneficiario')) || null);
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    const id = this.idBeneficiario();
    if (id !== null) {
      this.beneficiarios
        .obtener(id)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (b) => this.nombreBeneficiario.set(b.nombre ?? `DNI ${b.nroDoc}`),
          error: () => this.nombreBeneficiario.set(`código ${id}`),
        });
    }

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));

    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!this.busqueda.value.trim() || this.idBeneficiario() !== null;
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.quitarBeneficiario();
  }

  protected quitarBeneficiario(): void {
    this.idBeneficiario.set(null);
    this.nombreBeneficiario.set(null);
    this.irAPagina(1);
  }

  protected async darDeBaja(familiar: Familiar): Promise<void> {
    const nombre = familiar.familiar ?? `código ${familiar.idFamiliar}`;
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja familiar',
      mensaje: `¿Confirmás que ${nombre} deja de figurar como familiar de ${familiar.beneficiario ?? 'este beneficiario'}? Los dos siguen como beneficiarios.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(familiar.id).subscribe({
      next: () => {
        this.mensaje.set(`Se quitó a ${nombre} como familiar.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const idBeneficiario = this.idBeneficiario();
    const pagina = this.pagina();

    if (actualizarUrl) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          idBeneficiario,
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
      .listar({ busqueda, idBeneficiario, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
