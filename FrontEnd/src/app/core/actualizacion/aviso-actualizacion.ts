import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { versionCargada, versionDe } from './version';

/** Cada cuánto se revisa si se publicó una versión nueva. */
const INTERVALO_MS = 60_000;

/**
 * Aviso de versión nueva. Al iniciar la aplicación, cada minuto y cada vez que se vuelve a la pestaña,
 * compara la versión de la página con la del index.html publicado (que el servidor entrega sin caché).
 * Si cambió, muestra una ventana centrada con el botón Actualizar, que recarga la página.
 * En desarrollo no hay versión (main.js sin hash) y no hace nada.
 */
@Component({
  selector: 'app-aviso-actualizacion',
  templateUrl: './aviso-actualizacion.html',
  styleUrl: './aviso-actualizacion.scss',
})
export class AvisoActualizacion implements OnInit {
  private readonly documento = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly version = versionCargada(this.documento);
  private revisando = false;

  protected readonly actualizando = signal(false);

  ngOnInit(): void {
    if (!this.version) {
      return;
    }

    const alVolver = () => {
      if (this.documento.visibilityState === 'visible') {
        void this.revisar();
      }
    };
    const intervalo = setInterval(() => void this.revisar(), INTERVALO_MS);
    this.documento.addEventListener('visibilitychange', alVolver);
    this.destroyRef.onDestroy(() => {
      clearInterval(intervalo);
      this.documento.removeEventListener('visibilitychange', alVolver);
    });

    void this.revisar();
  }

  protected actualizar(): void {
    this.actualizando.set(true);
    this.documento.location.reload();
  }

  /** El aviso no se cierra con Escape: la única salida es actualizar. */
  protected alCancelar(evento: Event): void {
    evento.preventDefault();
  }

  private async revisar(): Promise<void> {
    const dialogo = this.dialogo().nativeElement;
    if (this.revisando || dialogo.open) {
      return;
    }

    this.revisando = true;
    try {
      const respuesta = await fetch(`index.html?v=${Date.now()}`, { cache: 'no-store' });
      const publicada = respuesta.ok ? versionDe(await respuesta.text()) : null;
      // Si el servidor no responde (por ejemplo, mientras se publica) se vuelve a probar más tarde.
      if (publicada && publicada !== this.version) {
        dialogo.showModal();
      }
    } catch {
      // Sin conexión con el servidor: se reintenta en la próxima revisión.
    } finally {
      this.revisando = false;
    }
  }
}
