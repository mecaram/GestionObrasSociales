import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte } from '../../../shared/importes';
import { Categoria } from '../categoria.model';
import { CategoriasService } from '../categorias.service';

@Component({
  selector: 'app-categoria-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './categoria-detalle.html',
})
export class CategoriaDetalle {
  private readonly api = inject(CategoriasService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly idCategoria = inject(ActivatedRoute).snapshot.paramMap.get('idCategoria') ?? '';
  protected readonly categoria = signal<Categoria | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idCategoria)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => {
          this.categoria.set(c);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const c = this.categoria();
    if (!c) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja categoría',
      mensaje: `¿Confirmás la baja de la categoría ${c.idCategoria}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(c.idCategoria).subscribe({
      next: () =>
        this.router.navigate(['/archivos/categorias'], {
          state: { mensaje: `Se dio de baja la categoría ${c.idCategoria}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
