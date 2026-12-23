import { Component, input } from '@angular/core';
import { OrdenListado } from './orden-listado';

/**
 * Título de columna que ordena el listado al hacer clic; otro clic invierte el sentido:
 * `<th scope="col" appColumnaOrden="nombre" [orden]="orden">Nombre</th>`
 */
@Component({
  selector: 'th[appColumnaOrden]',
  template: `
    <button
      type="button"
      class="orden-columna"
      title="Ordenar por esta columna"
      [class.activa]="orden().sentido(campo()) !== null"
      (click)="orden().ordenarPor(campo())"
    >
      <ng-content /><span class="flecha-orden" aria-hidden="true">{{
        orden().sentido(campo()) === 'descending' ? '▼' : '▲'
      }}</span>
    </button>
  `,
  host: { '[attr.aria-sort]': "orden().sentido(campo()) ?? 'none'" },
})
export class ColumnaOrden<C extends string> {
  readonly campo = input.required<C>({ alias: 'appColumnaOrden' });
  readonly orden = input.required<OrdenListado<C>>();
}
