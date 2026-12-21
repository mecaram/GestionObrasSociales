import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Empresa } from '../empresa.model';
import { EmpresasService } from '../empresas.service';

@Component({
  selector: 'app-empresa-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './empresa-detalle.html',
})
export class EmpresaDetalle {
  private readonly api = inject(EmpresasService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idEmpresa = Number(inject(ActivatedRoute).snapshot.paramMap.get('idEmpresa'));
  protected readonly empresa = signal<Empresa | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idEmpresa)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (s) => {
          this.empresa.set(s);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const s = this.empresa();
    if (!s) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja empresa',
      mensaje: `¿Confirmás la baja de la empresa ${s.empresa ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(s.idEmpresa).subscribe({
      next: () =>
        this.router.navigate(['/archivos/empresas'], {
          state: { mensaje: `Se dio de baja la empresa ${s.empresa ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
