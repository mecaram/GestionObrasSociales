import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { describirPeriodo } from '../../importes-suscripciones/importe-suscripcion.model';
import { describirConsultorio } from '../../servicios/servicio.model';
import { GastoCompartido } from '../gasto-compartido.model';
import { GastosCompartidosService } from '../gastos-compartidos.service';

@Component({
  selector: 'app-gasto-compartido-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './gasto-compartido-detalle.html',
})
export class GastoCompartidoDetalle {
  private readonly api = inject(GastosCompartidosService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly idGastoCompartido = Number(inject(ActivatedRoute).snapshot.paramMap.get('idGastoCompartido'));
  protected readonly gasto = signal<GastoCompartido | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.idGastoCompartido)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (g) => {
          this.gasto.set(g);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const g = this.gasto();
    if (!g) {
      return;
    }

    const descripcion = `${describirConsultorio(g)} ${describirPeriodo(g.periodoMes, g.periodoAnio)}`;
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja gasto compartido',
      mensaje: `¿Confirmás la baja del gasto compartido de ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(g.idGastoCompartido).subscribe({
      next: () =>
        this.router.navigate(['/archivos/gastos-compartidos'], {
          state: { mensaje: `Se dio de baja el gasto compartido de ${descripcion}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
