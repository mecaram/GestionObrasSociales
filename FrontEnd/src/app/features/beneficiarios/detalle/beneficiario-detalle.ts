import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Beneficiario, formatearFecha } from '../beneficiario.model';
import { BeneficiariosService } from '../beneficiarios.service';

@Component({
  selector: 'app-beneficiario-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './beneficiario-detalle.html',
})
export class BeneficiarioDetalle {
  private readonly api = inject(BeneficiariosService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idBeneficiario = Number(inject(ActivatedRoute).snapshot.paramMap.get('idBeneficiario'));
  protected readonly beneficiario = signal<Beneficiario | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);
  protected readonly formatearFecha = formatearFecha;

  constructor() {
    this.api
      .obtener(this.idBeneficiario)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (b) => {
          this.beneficiario.set(b);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const b = this.beneficiario();
    if (!b) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja beneficiario',
      mensaje: `¿Confirmás la baja de ${b.nombre ?? 'este beneficiario'} (documento ${b.nroDoc})? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(b.idBeneficiario).subscribe({
      next: () =>
        this.router.navigate(['/archivos/beneficiarios'], {
          state: { mensaje: `Se dio de baja a ${b.nombre ?? b.nroDoc}.` },
        }),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
