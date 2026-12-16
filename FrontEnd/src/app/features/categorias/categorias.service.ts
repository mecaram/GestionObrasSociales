import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Categoria, CategoriaCrear, CategoriaDatos } from './categoria.model';

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/categorias`;

  /** Lista para desplegables (por ejemplo, en Médicos). Se descarta al modificar categorías. */
  private todas$?: Observable<Categoria[]>;

  /** Son pocas (una por letra): siempre se piden todas. */
  listar(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(this.url);
  }

  todas(): Observable<Categoria[]> {
    return (this.todas$ ??= this.listar().pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idCategoria: string): Observable<Categoria> {
    return this.http.get<Categoria>(`${this.url}/${encodeURIComponent(idCategoria)}`);
  }

  crear(datos: CategoriaCrear): Observable<Categoria> {
    return this.http.post<Categoria>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idCategoria: string, datos: CategoriaDatos): Observable<Categoria> {
    return this.http
      .put<Categoria>(`${this.url}/${encodeURIComponent(idCategoria)}`, datos)
      .pipe(tap(() => this.descartarLista()));
  }

  eliminar(idCategoria: string): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${encodeURIComponent(idCategoria)}`)
      .pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todas$ = undefined;
  }
}
