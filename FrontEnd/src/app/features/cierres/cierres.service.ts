import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Cierre } from './cierre.model';

@Injectable({ providedIn: 'root' })
export class CierresService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/cierres`;

  listar(pagina: number, tamanioPagina: number): Observable<Pagina<Cierre>> {
    const params = new HttpParams().set('pagina', pagina).set('tamanioPagina', tamanioPagina);
    return this.http.get<Pagina<Cierre>>(this.url, { params });
  }

  /** Abre un cierre nuevo; la API cierra el que estaba activo. */
  abrir(): Observable<Cierre> {
    return this.http.post<Cierre>(this.url, null);
  }

  cerrar(idCierre: number): Observable<Cierre> {
    return this.http.post<Cierre>(`${this.url}/${idCierre}/cerrar`, null);
  }

  /** Cierre activo; la API responde 409 si no hay ninguno o hay más de uno. */
  activo(): Observable<Cierre> {
    return this.http.get<Cierre>(`${this.url}/activo`);
  }
}
