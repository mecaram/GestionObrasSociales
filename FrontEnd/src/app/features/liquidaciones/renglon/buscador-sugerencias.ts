import { computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { Pagina } from '../../../shared/pagina';

/** Cantidad de sugerencias que se muestran. */
export const MAX_SUGERENCIAS = 8;

/** Letras mínimas para empezar a buscar por nombre. */
const MINIMO_LETRAS = 3;

/** El texto tiene letras: se busca por nombre en vez de por número. */
export function tieneLetras(texto: string | null | undefined): boolean {
  return /[^\d\s.]/.test(texto ?? '');
}

/**
 * Lista de sugerencias para un campo que acepta un número (DNI, código) o un nombre.
 * Cuando el usuario escribe letras, busca con `buscar` y muestra hasta MAX_SUGERENCIAS resultados,
 * que se recorren con las flechas, se eligen con Enter o con un clic, y se cierran con Escape.
 * Crearlo en un inicializador de campo del componente (necesita el contexto de inyección).
 */
export class BuscadorSugerencias<T> {
  private readonly resultados = signal<T[]>([]);
  private readonly total = signal(0);
  private readonly abierta = signal(false);

  readonly buscando = signal(false);
  readonly sinCoincidencias = signal(false);
  readonly indice = signal(-1);
  readonly sugerencias = computed(() => (this.abierta() ? this.resultados() : []));
  readonly hayMas = computed(() => this.total() > this.resultados().length);

  constructor(
    control: FormControl<string>,
    buscar: (texto: string) => Observable<Pagina<T>>,
    private readonly alElegir: (elemento: T) => void,
  ) {
    control.valueChanges
      .pipe(
        map((texto) => texto.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((texto) => {
          this.sinCoincidencias.set(false);
          if (!tieneLetras(texto) || texto.replace(/\s/g, '').length < MINIMO_LETRAS) {
            return of(null);
          }
          this.buscando.set(true);
          return buscar(texto).pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((pagina) => {
        this.buscando.set(false);
        this.resultados.set(pagina?.elementos ?? []);
        this.total.set(pagina?.total ?? 0);
        this.indice.set(pagina && pagina.elementos.length > 0 ? 0 : -1);
        this.sinCoincidencias.set(pagina !== null && pagina.total === 0);
        this.abierta.set(pagina !== null);
      });
  }

  elegir(elemento: T): void {
    this.resultados.set([]);
    this.abierta.set(false);
    this.alElegir(elemento);
  }

  abrir(): void {
    this.abierta.set(true);
  }

  cerrar(): void {
    this.abierta.set(false);
  }

  /** Flechas para moverse por la lista, Enter para elegir y Escape para cerrarla. */
  teclear(evento: KeyboardEvent): void {
    const lista = this.sugerencias();
    if (lista.length === 0) {
      return;
    }

    switch (evento.key) {
      case 'ArrowDown':
        evento.preventDefault();
        this.indice.update((i) => (i + 1) % lista.length);
        break;
      case 'ArrowUp':
        evento.preventDefault();
        this.indice.update((i) => (i <= 0 ? lista.length - 1 : i - 1));
        break;
      case 'Enter':
        // Evita que Enter envíe el formulario mientras se elige de la lista.
        evento.preventDefault();
        if (this.indice() >= 0) {
          this.elegir(lista[this.indice()]);
        }
        break;
      case 'Escape':
        evento.preventDefault();
        this.cerrar();
        break;
    }
  }
}
