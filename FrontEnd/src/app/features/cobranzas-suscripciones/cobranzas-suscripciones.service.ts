import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { parametrosDeListado } from '../../shared/orden/orden-listado';
import { Pagina } from '../../shared/pagina';
import { ImporteSuscripcion } from '../importes-suscripciones/importe-suscripcion.model';
import { CobranzaSuscripcion, CobranzaSuscripcionDatos, FiltroCobranzasSuscripciones, ReciboDatos } from './cobranza-suscripcion.model';

@Injectable({ providedIn: 'root' })
export class CobranzasSuscripcionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/cobranzas-suscripciones`;

  listar(filtro: FiltroCobranzasSuscripciones): Observable<Pagina<CobranzaSuscripcion>> {
    let params = parametrosDeListado(filtro);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.suscripcion) {
      params = params.set('suscripcion', filtro.suscripcion);
    }
    if (filtro.anio) {
      params = params.set('anio', filtro.anio);
    }
    if (filtro.recibo) {
      params = params.set('recibo', filtro.recibo);
    }
    return this.http.get<Pagina<CobranzaSuscripcion>>(this.url, { params });
  }

  obtener(id: number): Observable<CobranzaSuscripcion> {
    return this.http.get<CobranzaSuscripcion>(`${this.url}/${id}`);
  }

  /** Suscripciones y períodos que el beneficiario todavía no pagó, del más viejo al más reciente. */
  pendientes(idBeneficiario: number): Observable<ImporteSuscripcion[]> {
    return this.http.get<ImporteSuscripcion[]>(`${this.url}/pendientes`, { params: { idBeneficiario } });
  }

  /** Registra los períodos con un mismo recibo; devuelve una cobranza por período. */
  crear(datos: ReciboDatos): Observable<CobranzaSuscripcion[]> {
    return this.http.post<CobranzaSuscripcion[]>(this.url, datos);
  }

  actualizar(id: number, datos: CobranzaSuscripcionDatos): Observable<CobranzaSuscripcion> {
    return this.http.put<CobranzaSuscripcion>(`${this.url}/${id}`, datos);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
