import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Prestador, PrestadorDatos, PrestadorResumen, FiltroPrestadores } from './prestador.model';

@Injectable({ providedIn: 'root' })
export class PrestadoresService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/prestadores`;

  /** Lista completa para desplegables (por ejemplo, en Liquidaciones). Se descarta al modificar prestadores. */
  private todos$?: Observable<Prestador[]>;

  listar(filtro: FiltroPrestadores): Observable<Pagina<PrestadorResumen>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<PrestadorResumen>>(this.url, { params });
  }

  todos(): Observable<Prestador[]> {
    return (this.todos$ ??= this.http
      .get<Prestador[]>(`${this.url}/todos`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idPrestador: number): Observable<PrestadorResumen> {
    return this.http.get<PrestadorResumen>(`${this.url}/${idPrestador}`);
  }

  crear(datos: PrestadorDatos): Observable<PrestadorResumen> {
    return this.http.post<PrestadorResumen>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idPrestador: number, datos: PrestadorDatos): Observable<PrestadorResumen> {
    return this.http
      .put<PrestadorResumen>(`${this.url}/${idPrestador}`, datos)
      .pipe(tap(() => this.descartarLista()));
  }

  eliminar(idPrestador: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idPrestador}`).pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todos$ = undefined;
  }
}
