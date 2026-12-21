import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte } from '../../../shared/importes';
import { Consultorio } from '../consultorio.model';
import { ConsultoriosService } from '../consultorios.service';

@Component({
  selector: 'app-consultorio-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './consultorio-detalle.html',
})
export class ConsultorioDetalle {
  private readonly api = inject(ConsultoriosService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly idConsultorio = Number(inject(ActivatedRoute).snapshot.paramMap.get('idConsultorio'));
  protected readonly consultorio = signal<Consultorio | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idConsultorio)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => {
          this.consultorio.set(c);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const c = this.consultorio();
    if (!c) {
      return;
    }

    const descripcion = [c.consultorio, c.profesional].filter((t) => !!t).join(' – ');
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja consultorio',
      mensaje: `¿Confirmás la baja del consultorio ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(c.idConsultorio).subscribe({
      next: () =>
        this.router.navigate(['/archivos/consultorios'], {
          state: { mensaje: `Se dio de baja el consultorio ${descripcion}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
