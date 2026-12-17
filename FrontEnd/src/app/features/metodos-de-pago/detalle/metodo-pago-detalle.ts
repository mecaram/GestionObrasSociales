import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { MetodoPago } from '../metodo-pago.model';
import { MetodosPagoService } from '../metodos-de-pago.service';

@Component({
  selector: 'app-metodo-pago-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './metodo-pago-detalle.html',
})
export class MetodoPagoDetalle {
  private readonly api = inject(MetodosPagoService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idMetodoPago = Number(inject(ActivatedRoute).snapshot.paramMap.get('idMetodoPago'));
  protected readonly metodo = signal<MetodoPago | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idMetodoPago)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (e) => {
          this.metodo.set(e);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const e = this.metodo();
    if (!e) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja método de pago',
      mensaje: `¿Confirmás la baja del método de pago ${e.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(e.idMetodoPago).subscribe({
      next: () =>
        this.router.navigate(['/archivos/metodos-de-pago'], {
          state: { mensaje: `Se dio de baja el método de pago ${e.nombre ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
