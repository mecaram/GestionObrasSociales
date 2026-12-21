import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroImportesCuota, ImporteCuota, ImporteCuotaDatos } from './importe-cuota.model';

@Injectable({ providedIn: 'root' })
export class ImportesCuotaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/importes-cuota`;

  listar(filtro: FiltroImportesCuota): Observable<Pagina<ImporteCuota>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.suscripcion) {
      params = params.set('suscripcion', filtro.suscripcion);
    }
    if (filtro.anio) {
      params = params.set('anio', filtro.anio);
    }
    return this.http.get<Pagina<ImporteCuota>>(this.url, { params });
  }

  /** Años con importes cargados, para el filtro. */
  anios(): Observable<number[]> {
    return this.http.get<number[]>(`${this.url}/anios`);
  }

  obtener(idImporteCuota: number): Observable<ImporteCuota> {
    return this.http.get<ImporteCuota>(`${this.url}/${idImporteCuota}`);
  }

  crear(datos: ImporteCuotaDatos): Observable<ImporteCuota> {
    return this.http.post<ImporteCuota>(this.url, datos);
  }

  actualizar(idImporteCuota: number, datos: ImporteCuotaDatos): Observable<ImporteCuota> {
    return this.http.put<ImporteCuota>(`${this.url}/${idImporteCuota}`, datos);
  }

  eliminar(idImporteCuota: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idImporteCuota}`);
  }
}
