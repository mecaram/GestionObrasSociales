import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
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
  /** Todos los períodos del mismo recibo, incluido este. */
  protected readonly recibo = signal<CobranzaSuscripcion[]>([]);
  protected readonly totalRecibo = computed(() => this.recibo().reduce((suma, c) => suma + (c.importe ?? 0), 0));
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    // Desde la tabla del recibo se pasa de una cobranza a otra sin salir de esta pantalla.
    inject(ActivatedRoute)
      .paramMap.pipe(
        switchMap((p) => this.api.obtener(Number(p.get('id')))),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (c) => {
          this.cobranza.set(c);
          this.cargando.set(false);
          this.cargarRecibo(c);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  private cargarRecibo(c: CobranzaSuscripcion): void {
    if (c.idRecibo === null) {
      this.recibo.set([]);
      return;
    }
    this.api
      .listar({ recibo: c.idRecibo, orden: 'periodo', descendente: false, pagina: 1, tamanioPagina: 100 })
      .subscribe({
        next: (r) => this.recibo.set(r.elementos),
        error: (e) => this.error.set(mensajeDeError(e)),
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
      mensaje: `¿Confirmás la baja de la cobranza de ${descripcion}?${this.recibo().length > 1 ? ` Los otros períodos del recibo N.º ${c.idRecibo} no se borran.` : ''} Esta acción no se puede deshacer.`,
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
