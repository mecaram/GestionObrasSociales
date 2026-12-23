import { HttpParams } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { ParamMap } from '@angular/router';

export interface Orden<C extends string = string> {
  campo: C;
  descendente: boolean;
}

/** Orden de un listado, tal como lo recibe la API. Sin orden, la API usa el predeterminado de cada listado. */
export interface FiltroOrden {
  orden?: string;
  descendente?: boolean;
}

/** Parámetros comunes a todos los listados: página y orden. */
export function parametrosDeListado(filtro: FiltroOrden & { pagina: number; tamanioPagina: number }): HttpParams {
  const params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
  return filtro.orden ? params.set('orden', filtro.orden).set('descendente', !!filtro.descendente) : params;
}

/**
 * Columna y sentido por los que está ordenado un listado. Se elige con un clic en el título de la columna
 * (ver ColumnaOrden) y se guarda en la URL, salvo que sea el orden predeterminado.
 */
export class OrdenListado<C extends string = string> {
  private readonly elegido = signal<Orden<C> | null>(null);
  private readonly actual = computed(() => this.elegido() ?? this.predeterminado());

  constructor(
    private readonly campos: readonly C[],
    /** Tiene que ser el mismo que usa la API cuando no se indica el orden. */
    private readonly predeterminado: () => Orden<C>,
    private readonly alCambiar: () => void,
  ) {}

  /** Ordena por la columna; si ya estaba ordenado por ella, invierte el sentido. */
  ordenarPor(campo: C): void {
    const { campo: anterior, descendente } = this.actual();
    this.elegido.set({ campo, descendente: anterior === campo && !descendente });
    this.alCambiar();
  }

  sentido(campo: C): 'ascending' | 'descending' | null {
    const { campo: actual, descendente } = this.actual();
    return actual === campo ? (descendente ? 'descending' : 'ascending') : null;
  }

  /** Orden para pedirle a la API. */
  filtro(): FiltroOrden {
    const { campo, descendente } = this.actual();
    return { orden: campo, descendente };
  }

  leerUrl(parametros: ParamMap): void {
    const campo = this.campos.find((c) => c === parametros.get('orden'));
    this.elegido.set(campo ? { campo, descendente: parametros.get('sentido') === 'desc' } : null);
  }

  parametrosUrl(): { orden: C | null; sentido: 'asc' | 'desc' | null } {
    const { campo, descendente } = this.actual();
    const inicial = this.predeterminado();
    return campo === inicial.campo && descendente === inicial.descendente
      ? { orden: null, sentido: null }
      : { orden: campo, sentido: descendente ? 'desc' : 'asc' };
  }
}
