import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { Servicio } from '../servicio.model';
import { ServiciosService } from '../servicios.service';

@Component({
  selector: 'app-servicio-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './servicio-detalle.html',
})
export class ServicioDetalle {
  private readonly api = inject(ServiciosService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly idServicio = Number(inject(ActivatedRoute).snapshot.paramMap.get('idServicio'));
  protected readonly servicio = signal<Servicio | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idServicio)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (s) => {
          this.servicio.set(s);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const s = this.servicio();
    if (!s) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja servicio',
      mensaje: `¿Confirmás la baja del servicio ${s.servicio ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(s.idServicio).subscribe({
      next: () =>
        this.router.navigate(['/archivos/servicios'], {
          state: { mensaje: `Se dio de baja el servicio ${s.servicio ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
