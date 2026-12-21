import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Localidad } from '../localidad.model';
import { LocalidadesService } from '../localidades.service';

@Component({
  selector: 'app-localidad-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './localidad-detalle.html',
})
export class LocalidadDetalle {
  private readonly api = inject(LocalidadesService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idLocalidad = Number(inject(ActivatedRoute).snapshot.paramMap.get('idLocalidad'));
  protected readonly localidad = signal<Localidad | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idLocalidad)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (e) => {
          this.localidad.set(e);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const e = this.localidad();
    if (!e) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja localidad',
      mensaje: `¿Confirmás la baja de la localidad ${e.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(e.idLocalidad).subscribe({
      next: () =>
        this.router.navigate(['/archivos/localidades'], {
          state: { mensaje: `Se dio de baja la localidad ${e.nombre ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
