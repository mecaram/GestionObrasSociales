import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Banco } from '../banco.model';
import { BancosService } from '../bancos.service';

@Component({
  selector: 'app-banco-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './banco-detalle.html',
})
export class BancoDetalle {
  private readonly api = inject(BancosService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idBanco = Number(inject(ActivatedRoute).snapshot.paramMap.get('idBanco'));
  protected readonly banco = signal<Banco | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idBanco)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => {
          this.banco.set(c);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const c = this.banco();
    if (!c) {
      return;
    }

    const descripcion = [c.banco, c.sucursal, c.nroCuenta].filter((t) => !!t).join(' – ');
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja banco',
      mensaje: `¿Confirmás la baja del banco ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(c.idBanco).subscribe({
      next: () =>
        this.router.navigate(['/archivos/bancos'], {
          state: { mensaje: `Se dio de baja el banco ${descripcion}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
