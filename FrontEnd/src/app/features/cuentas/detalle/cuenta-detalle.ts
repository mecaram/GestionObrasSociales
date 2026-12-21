import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Cuenta, describirCuenta } from '../cuenta.model';
import { CuentasService } from '../cuentas.service';

@Component({
  selector: 'app-cuenta-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './cuenta-detalle.html',
})
export class CuentaDetalle {
  private readonly api = inject(CuentasService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idCuenta = Number(inject(ActivatedRoute).snapshot.paramMap.get('idCuenta'));
  protected readonly cuenta = signal<Cuenta | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idCuenta)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => {
          this.cuenta.set(c);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const c = this.cuenta();
    if (!c) {
      return;
    }

    const descripcion = describirCuenta(c);
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja cuenta',
      mensaje: `¿Confirmás la baja de la cuenta ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(c.idCuenta).subscribe({
      next: () =>
        this.router.navigate(['/archivos/cuentas'], { state: { mensaje: `Se dio de baja la cuenta ${descripcion}.` } }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
