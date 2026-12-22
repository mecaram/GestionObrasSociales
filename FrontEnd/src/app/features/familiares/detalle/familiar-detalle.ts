import { Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { formatearFecha } from '../../../shared/fechas';
import { Familiar, describirPersona } from '../familiar.model';
import { FamiliaresService } from '../familiares.service';

@Component({
  selector: 'app-familiar-detalle',
  imports: [RouterLink, DialogoConfirmacion],
  templateUrl: './familiar-detalle.html',
})
export class FamiliarDetalle {
  private readonly api = inject(FamiliaresService);
  private readonly router = inject(Router);
  private readonly dialogo = viewChild.required(DialogoConfirmacion);

  protected readonly formatearFecha = formatearFecha;
  protected readonly describirPersona = describirPersona;
  protected readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  protected readonly familiar = signal<Familiar | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal((history.state as { mensaje?: string } | null)?.mensaje ?? null);

  constructor() {
    this.api
      .obtener(this.id)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (f) => {
          this.familiar.set(f);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.cargando.set(false);
        },
      });
  }

  protected async darDeBaja(): Promise<void> {
    const f = this.familiar();
    if (!f) {
      return;
    }

    const nombre = f.familiar ?? `código ${f.idFamiliar}`;
    const confirmado = await this.dialogo().abrir({
      titulo: 'Quitar familiar',
      mensaje: `¿Confirmás que ${nombre} deja de figurar como familiar de ${f.beneficiario ?? 'este beneficiario'}? Los dos siguen como beneficiarios.`,
      textoConfirmar: 'Quitar',
      peligro: true,
    });
    if (!confirmado) {
      return;
    }

    this.mensaje.set(null);
    this.error.set(null);
    this.api.eliminar(f.id).subscribe({
      next: () => this.router.navigate(['/archivos/familiares'], { state: { mensaje: `Se quitó a ${nombre} como familiar.` } }),
      error: (err) => this.error.set(mensajeDeError(err)),
    });
  }
}
