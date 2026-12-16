import { Component, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MENU } from './menu.config';

@Component({
  selector: 'app-menu-lateral',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu-lateral.html',
  styleUrl: './menu-lateral.scss',
})
export class MenuLateral {
  /** Se emite al elegir una opción (en pantallas chicas cierra el menú). */
  readonly navego = output<void>();

  protected readonly grupos = MENU;
  private readonly abiertos = signal<ReadonlySet<string>>(new Set(MENU.map((g) => g.id)));

  protected estaAbierto(id: string): boolean {
    return this.abiertos().has(id);
  }

  protected alternar(id: string): void {
    this.abiertos.update((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(id)) {
        nuevo.delete(id);
      } else {
        nuevo.add(id);
      }
      return nuevo;
    });
  }
}
