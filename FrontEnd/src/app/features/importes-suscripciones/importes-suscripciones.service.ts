import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroImportesSuscripciones, ImporteSuscripcion, ImporteSuscripcionDatos } from './importe-suscripcion.model';

@Injectable({ providedIn: 'root' })
export class ImportesSuscripcionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/importes-suscripciones`;

  listar(filtro: FiltroImportesSuscripciones): Observable<Pagina<ImporteSuscripcion>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.suscripcion) {
      params = params.set('suscripcion', filtro.suscripcion);
    }
    if (filtro.anio) {
      params = params.set('anio', filtro.anio);
    }
    return this.http.get<Pagina<ImporteSuscripcion>>(this.url, { params });
  }

  /** Años con importes cargados, para el filtro. */
  anios(): Observable<number[]> {
    return this.http.get<number[]>(`${this.url}/anios`);
  }

  /** Lista completa, del período más reciente al más viejo, para elegir qué se cobra. */
  todos(): Observable<ImporteSuscripcion[]> {
    return this.http.get<ImporteSuscripcion[]>(`${this.url}/todos`);
  }

  obtener(idImporteSuscripcion: number): Observable<ImporteSuscripcion> {
    return this.http.get<ImporteSuscripcion>(`${this.url}/${idImporteSuscripcion}`);
  }

  crear(datos: ImporteSuscripcionDatos): Observable<ImporteSuscripcion> {
    return this.http.post<ImporteSuscripcion>(this.url, datos);
  }

  actualizar(idImporteSuscripcion: number, datos: ImporteSuscripcionDatos): Observable<ImporteSuscripcion> {
    return this.http.put<ImporteSuscripcion>(`${this.url}/${idImporteSuscripcion}`, datos);
  }

  eliminar(idImporteSuscripcion: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idImporteSuscripcion}`);
  }
}
