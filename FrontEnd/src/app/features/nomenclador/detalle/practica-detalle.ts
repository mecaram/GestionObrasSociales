import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearUnidades } from '../../../shared/importes';
import { Practica, descripcionTipoPractica } from '../practica.model';
import { NomencladorService } from '../nomenclador.service';

@Component({
  selector: 'app-practica-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './practica-detalle.html',
})
export class PracticaDetalle {
  private readonly api = inject(NomencladorService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearUnidades = formatearUnidades;
  protected readonly descripcionTipoPractica = descripcionTipoPractica;
  protected readonly idPractica = Number(inject(ActivatedRoute).snapshot.paramMap.get('idPractica'));
  protected readonly practica = signal<Practica | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idPractica)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (p) => {
          this.practica.set(p);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const p = this.practica();
    if (!p) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja práctica',
      mensaje: `¿Confirmás la baja de la práctica ${p.codigo ?? ''} ${p.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(p.idPractica).subscribe({
      next: () =>
        this.router.navigate(['/archivos/nomenclador'], {
          state: { mensaje: `Se dio de baja la práctica ${p.codigo ?? ''} ${p.nombre ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
