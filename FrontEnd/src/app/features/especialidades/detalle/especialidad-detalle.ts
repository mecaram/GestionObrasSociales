import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { EspecialidadResumen } from '../especialidad.model';
import { EspecialidadesService } from '../especialidades.service';

@Component({
  selector: 'app-especialidad-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './especialidad-detalle.html',
})
export class EspecialidadDetalle {
  private readonly api = inject(EspecialidadesService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idEspecialidad = Number(inject(ActivatedRoute).snapshot.paramMap.get('idEspecialidad'));
  protected readonly especialidad = signal<EspecialidadResumen | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idEspecialidad)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (e) => {
          this.especialidad.set(e);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const e = this.especialidad();
    if (!e) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja especialidad',
      mensaje: `¿Confirmás la baja de la especialidad ${e.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(e.idEspecialidad).subscribe({
      next: () =>
        this.router.navigate(['/archivos/especialidades'], {
          state: { mensaje: `Se dio de baja la especialidad ${e.nombre ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
