import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte } from '../../../shared/importes';
import { Categoria } from '../categoria.model';
import { CategoriasService } from '../categorias.service';

@Component({
  selector: 'app-categorias-listado',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './categorias-listado.html',
})
export class CategoriasListado {
  private readonly api = inject(CategoriasService);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly categorias = signal<Categoria[] | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .listar()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (categorias) => this.mostrar(categorias),
        error: (e) => this.mostrarError(e),
      });
  }

  protected async darDeBaja(categoria: Categoria): Promise<void> {
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja categoría',
      mensaje: `¿Confirmás la baja de la categoría ${categoria.idCategoria}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(categoria.idCategoria).subscribe({
      next: () => {
        this.mensaje.set(`Se dio de baja la categoría ${categoria.idCategoria}.`);
        this.categorias.update((lista) => lista?.filter((c) => c.idCategoria !== categoria.idCategoria) ?? null);
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private mostrar(categorias: Categoria[]): void {
    this.categorias.set(categorias);
    this.cargando.set(false);
  }

  private mostrarError(e: unknown): void {
    this.error.set(mensajeDeError(e));
    this.cargando.set(false);
  }
}
