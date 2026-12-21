import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { Proveedor } from '../proveedor.model';
import { ProveedoresService } from '../proveedores.service';

@Component({
  selector: 'app-proveedor-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './proveedor-detalle.html',
})
export class ProveedorDetalle {
  private readonly api = inject(ProveedoresService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly idProveedor = Number(inject(ActivatedRoute).snapshot.paramMap.get('idProveedor'));
  protected readonly proveedor = signal<Proveedor | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idProveedor)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (e) => {
          this.proveedor.set(e);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const e = this.proveedor();
    if (!e) {
      return;
    }

    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja proveedor',
      mensaje: `¿Confirmás la baja del proveedor ${e.nombre ?? ''}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(e.idProveedor).subscribe({
      next: () =>
        this.router.navigate(['/archivos/proveedores'], {
          state: { mensaje: `Se dio de baja el proveedor ${e.nombre ?? ''}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
