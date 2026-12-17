import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroMetodosPago, MetodoPago, MetodoPagoDatos } from './metodo-pago.model';

@Injectable({ providedIn: 'root' })
export class MetodosPagoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/metodos-de-pago`;

  /** Lista completa para desplegables. Se descarta al modificar métodos de pago. */
  private todos$?: Observable<MetodoPago[]>;

  listar(filtro: FiltroMetodosPago): Observable<Pagina<MetodoPago>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<MetodoPago>>(this.url, { params });
  }

  todos(): Observable<MetodoPago[]> {
    return (this.todos$ ??= this.http
      .get<MetodoPago[]>(`${this.url}/todos`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idMetodoPago: number): Observable<MetodoPago> {
    return this.http.get<MetodoPago>(`${this.url}/${idMetodoPago}`);
  }

  crear(datos: MetodoPagoDatos): Observable<MetodoPago> {
    return this.http.post<MetodoPago>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idMetodoPago: number, datos: MetodoPagoDatos): Observable<MetodoPago> {
    return this.http
      .put<MetodoPago>(`${this.url}/${idMetodoPago}`, datos)
      .pipe(tap(() => this.descartarLista()));
  }

  eliminar(idMetodoPago: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idMetodoPago}`).pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todos$ = undefined;
  }
}
