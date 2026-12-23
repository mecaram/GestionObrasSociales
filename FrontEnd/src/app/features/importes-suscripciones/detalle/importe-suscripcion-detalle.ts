import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte } from '../../../shared/importes';
import { ImporteSuscripcion, describirPeriodo } from '../importe-suscripcion.model';
import { ImportesSuscripcionesService } from '../importes-suscripciones.service';

@Component({
  selector: 'app-importe-suscripcion-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './importe-suscripcion-detalle.html',
})
export class ImporteSuscripcionDetalle {
  private readonly api = inject(ImportesSuscripcionesService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly idImporteSuscripcion = Number(inject(ActivatedRoute).snapshot.paramMap.get('idImporteSuscripcion'));
  protected readonly importe = signal<ImporteSuscripcion | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idImporteSuscripcion)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (i) => {
          this.importe.set(i);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const i = this.importe();
    if (!i) {
      return;
    }

    const descripcion = `${i.suscripcionDescripcion ?? ''} ${describirPeriodo(i.periodoMes, i.periodoAnio)}`;
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja importe de suscripción',
      mensaje: `¿Confirmás la baja del importe de ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(i.idImporteSuscripcion).subscribe({
      next: () =>
        this.router.navigate(['/archivos/importes-suscripciones'], {
          state: { mensaje: `Se dio de baja el importe de ${descripcion}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
