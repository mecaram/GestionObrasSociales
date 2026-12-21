import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoActualizacion } from './core/actualizacion/aviso-actualizacion';
import { MenuLateral } from './core/layout/menu-lateral/menu-lateral';

@Component({
  imports: [RouterOutlet, MenuLateral, AvisoActualizacion],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: {
    '(document:keydown.escape)': 'cerrarMenu()',
  },
})
export class App {
  /** Solo se usa en pantallas chicas, donde el menú se despliega sobre el contenido. */
  protected readonly menuAbierto = signal(false);

  protected alternarMenu(): void {
    this.menuAbierto.update((abierto) => !abierto);
  }

  protected cerrarMenu(): void {
    this.menuAbierto.set(false);
  }
}
