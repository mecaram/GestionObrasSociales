import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { formatearImporte } from '../../../shared/importes';
import { describirPersona } from '../../familiares/familiar.model';
import { describirPeriodo } from '../../importes-suscripciones/importe-suscripcion.model';
import { CobranzaSuscripcion, describirSuscripcion } from '../cobranza-suscripcion.model';
import { CobranzasSuscripcionesService } from '../cobranzas-suscripciones.service';

@Component({
  selector: 'app-cobranza-suscripcion-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './cobranza-suscripcion-detalle.html',
})
export class CobranzaSuscripcionDetalle {
  private readonly api = inject(CobranzasSuscripcionesService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearImporte = formatearImporte;
  protected readonly formatearFecha = formatearFecha;
  protected readonly describirPeriodo = describirPeriodo;
  protected readonly describirPersona = describirPersona;
  protected readonly describirSuscripcion = describirSuscripcion;
  protected readonly cobranza = signal<CobranzaSuscripcion | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(Number(inject(ActivatedRoute).snapshot.paramMap.get('id')))
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (c) => {
          this.cobranza.set(c);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const c = this.cobranza();
    if (!c) {
      return;
    }

    const descripcion = `${describirSuscripcion(c)} de ${describirPersona(c.idBeneficiario, c.beneficiario, c.beneficiarioNroDoc)}`;
    const confirmado = await this.dialogo().abrir({
      titulo: 'Dar de baja cobranza',
      mensaje: `¿Confirmás la baja de la cobranza de ${descripcion}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(c.idCobranzaSuscripcion).subscribe({
      next: () =>
        this.router.navigate(['/procesos/cobranzas-suscripciones'], {
          state: { mensaje: `Se dio de baja la cobranza de ${descripcion}.` },
        }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
