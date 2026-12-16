import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte } from '../../../shared/importes';
import { Grupo } from '../grupo.model';
import { GruposService } from '../grupos.service';

@Component({
  selector: 'app-grupo-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './grupo-detalle.html',
})
export class GrupoDetalle {
  private readonly api = inject(GruposService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly idGrupo = Number(inject(ActivatedRoute).snapshot.paramMap.get('idGrupo'));
  protected readonly grupo = signal<Grupo | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idGrupo)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (g) => {
          this.grupo.set(g);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const g = this.grupo();
    if (!g) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja grupo',
      mensaje: `¿Confirmás la baja del grupo ${g.nombre ?? g.idGrupo}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(g.idGrupo).subscribe({
      next: () =>
        this.router.navigate(['/archivos/grupos'], {
          state: { mensaje: `Se dio de baja el grupo ${g.nombre ?? g.idGrupo}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
