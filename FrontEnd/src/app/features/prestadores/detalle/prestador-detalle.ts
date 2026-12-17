import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { PrestadorResumen } from '../prestador.model';
import { PrestadoresService } from '../prestadores.service';

@Component({
  selector: 'app-prestador-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './prestador-detalle.html',
})
export class PrestadorDetalle {
  private readonly api = inject(PrestadoresService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idPrestador = Number(inject(ActivatedRoute).snapshot.paramMap.get('idPrestador'));
  protected readonly prestador = signal<PrestadorResumen | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idPrestador)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (e) => {
          this.prestador.set(e);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const e = this.prestador();
    if (!e) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja prestador',
      mensaje: `¿Confirmás la baja del prestador ${e.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(e.idPrestador).subscribe({
      next: () =>
        this.router.navigate(['/archivos/prestadores'], {
          state: { mensaje: `Se dio de baja el prestador ${e.nombre ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
