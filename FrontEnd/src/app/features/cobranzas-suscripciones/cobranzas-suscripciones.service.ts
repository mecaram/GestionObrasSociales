import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { CobranzaSuscripcion, CobranzaSuscripcionDatos, FiltroCobranzasSuscripciones } from './cobranza-suscripcion.model';

@Injectable({ providedIn: 'root' })
export class CobranzasSuscripcionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/cobranzas-suscripciones`;

  listar(filtro: FiltroCobranzasSuscripciones): Observable<Pagina<CobranzaSuscripcion>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.suscripcion) {
      params = params.set('suscripcion', filtro.suscripcion);
    }
    if (filtro.anio) {
      params = params.set('anio', filtro.anio);
    }
    return this.http.get<Pagina<CobranzaSuscripcion>>(this.url, { params });
  }

  obtener(id: number): Observable<CobranzaSuscripcion> {
    return this.http.get<CobranzaSuscripcion>(`${this.url}/${id}`);
  }

  crear(datos: CobranzaSuscripcionDatos): Observable<CobranzaSuscripcion> {
    return this.http.post<CobranzaSuscripcion>(this.url, datos);
  }

  actualizar(id: number, datos: CobranzaSuscripcionDatos): Observable<CobranzaSuscripcion> {
    return this.http.put<CobranzaSuscripcion>(`${this.url}/${id}`, datos);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
