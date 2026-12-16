import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Medico } from '../medico.model';
import { MedicosService } from '../medicos.service';

@Component({
  selector: 'app-medico-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './medico-detalle.html',
})
export class MedicoDetalle {
  private readonly api = inject(MedicosService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idMedico = Number(inject(ActivatedRoute).snapshot.paramMap.get('idMedico'));
  protected readonly medico = signal<Medico | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idMedico)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (m) => {
          this.medico.set(m);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const m = this.medico();
    if (!m) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja médico',
      mensaje: `¿Confirmás la baja de ${m.nombre ?? 'este médico'}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(m.idMedico).subscribe({
      next: () =>
        this.router.navigate(['/archivos/medicos'], {
          state: { mensaje: `Se dio de baja a ${m.nombre ?? 'el médico'}.` },
        }),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
