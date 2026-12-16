import { Component, ElementRef, signal, viewChild } from '@angular/core';

export interface OpcionesDialogo {
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  peligro?: boolean;
}

/** Diálogo modal de confirmación. Uso: `const ok = await dialogo.abrir({ ... })`. */
@Component({
  selector: 'app-dialogo-confirmacion',
  templateUrl: './dialogo-confirmacion.html',
  styleUrl: './dialogo-confirmacion.scss',
})
export class DialogoConfirmacion {
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private resolver?: (confirmado: boolean) => void;

  protected readonly opciones = signal<OpcionesDialogo>({ titulo: '', mensaje: '' });

  abrir(opciones: OpcionesDialogo): Promise<boolean> {
    this.resolver?.(false);
    this.opciones.set(opciones);
    this.dialogo().nativeElement.showModal();
    return new Promise((resolve) => (this.resolver = resolve));
  }

  protected responder(confirmado: boolean): void {
    this.resolver?.(confirmado);
    this.resolver = undefined;
    this.dialogo().nativeElement.close();
  }

  /** También se dispara al cerrar con Escape. */
  protected alCerrar(): void {
    this.resolver?.(false);
    this.resolver = undefined;
  }
}
