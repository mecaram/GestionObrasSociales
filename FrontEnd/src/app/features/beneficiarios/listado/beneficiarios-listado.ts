import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged, merge } from 'rxjs';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { ColumnaOrden } from '../../../shared/orden/columna-orden';
import { OrdenListado } from '../../../shared/orden/orden-listado';
import { Pagina } from '../../../shared/pagina';
import { Beneficiario, TIPOS_BENEFICIARIO } from '../beneficiario.model';
import { BeneficiariosService } from '../beneficiarios.service';

@Component({
  selector: 'app-beneficiarios-listado',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion, ColumnaOrden],
  templateUrl: './beneficiarios-listado.html',
})
export class BeneficiariosListado {
  private readonly api = inject(BeneficiariosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);
  private consulta?: Subscription;

  protected readonly tipos = TIPOS_BENEFICIARIO;
  protected readonly tamanioPagina = 20;

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly tipo = new FormControl('', { nonNullable: true });
  /** Solo adheridos; si se marcan varios, a todos. */
  protected readonly obraSocial = new FormControl(false, { nonNullable: true });
  protected readonly sindicato = new FormControl(false, { nonNullable: true });
  protected readonly panteon = new FormControl(false, { nonNullable: true });
  protected readonly soloRepetidos = new FormControl(false, { nonNullable: true });

  protected readonly orden = new OrdenListado(
    ['nroDoc', 'nombre', 'tipo', 'celular', 'correo'],
    () => ({ campo: 'nombre', descendente: false }),
    () => this.irAPagina(1),
  );
  protected readonly pagina = signal(1);
  protected readonly resultado = signal<Pagina<Beneficiario> | null>(null);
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
    this.tipo.setValue(parametros.get('tipo') ?? '', { emitEvent: false });
    this.obraSocial.setValue(parametros.get('obraSocial') === 'true', { emitEvent: false });
    this.sindicato.setValue(parametros.get('sindicato') === 'true', { emitEvent: false });
    this.panteon.setValue(parametros.get('panteon') === 'true', { emitEvent: false });
    this.soloRepetidos.setValue(parametros.get('repetidos') === 'true', { emitEvent: false });
    this.orden.leerUrl(parametros);
    this.pagina.set(Math.max(1, Number(parametros.get('pagina')) || 1));
    this.mensaje.set((history.state as { mensaje?: string } | null)?.mensaje ?? null);

    this.busqueda.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));
    merge(
      this.tipo.valueChanges,
      this.obraSocial.valueChanges,
      this.sindicato.valueChanges,
      this.panteon.valueChanges,
      this.soloRepetidos.valueChanges,
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.irAPagina(1));

    // En la carga inicial la URL ya refleja los filtros: no se navega mientras
    // el router todavía está resolviendo la navegación hacia esta pantalla.
    this.cargar(false);
  }

  protected hayFiltros(): boolean {
    return !!(
      this.busqueda.value ||
      this.tipo.value ||
      this.obraSocial.value ||
      this.sindicato.value ||
      this.panteon.value ||
      this.soloRepetidos.value
    );
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('', { emitEvent: false });
    this.tipo.setValue('', { emitEvent: false });
    this.obraSocial.setValue(false, { emitEvent: false });
    this.sindicato.setValue(false, { emitEvent: false });
    this.panteon.setValue(false, { emitEvent: false });
    this.soloRepetidos.setValue(false, { emitEvent: false });
    this.irAPagina(1);
  }

  protected async darDeBaja(beneficiario: Beneficiario): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja beneficiario',
      mensaje: `¿Confirmás la baja de ${beneficiario.nombre ?? 'este beneficiario'} (documento ${beneficiario.nroDoc})? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(beneficiario.idBeneficiario).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja a ${beneficiario.nombre ?? beneficiario.nroDoc}.`);
        const quedaVacia = this.resultado()?.elementos.length === 1 && this.pagina() > 1;
        this.irAPagina(quedaVacia ? this.pagina() - 1 : this.pagina());
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(actualizarUrl = true): void {
    const busqueda = this.busqueda.value.trim();
    const tipo = Number(this.tipo.value) || null;
    const obraSocial = this.obraSocial.value;
    const sindicato = this.sindicato.value;
    const panteon = this.panteon.value;
    const repetidos = this.soloRepetidos.value;
    const pagina = this.pagina();

    if (actualizarUrl) {
      // Guarda los filtros y el orden en la URL para conservarlos al volver desde el detalle.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          busqueda: busqueda || null,
          tipo,
          obraSocial: obraSocial || null,
          sindicato: sindicato || null,
          panteon: panteon || null,
          repetidos: repetidos || null,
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
      .listar({ busqueda, tipo, obraSocial, sindicato, panteon, repetidos, ...this.orden.filtro(), pagina, tamanioPagina: this.tamanioPagina })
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
