import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Familiar, FamiliarDatos, FiltroFamiliares } from './familiar.model';

@Injectable({ providedIn: 'root' })
export class FamiliaresService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/familiares`;

  listar(filtro: FiltroFamiliares): Observable<Pagina<Familiar>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.idBeneficiario) {
      params = params.set('idBeneficiario', filtro.idBeneficiario);
    }
    return this.http.get<Pagina<Familiar>>(this.url, { params });
  }

  /** Parentescos ya cargados, para sugerirlos. */
  parentescos(): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/parentescos`);
  }

  obtener(id: number): Observable<Familiar> {
    return this.http.get<Familiar>(`${this.url}/${id}`);
  }

  crear(datos: FamiliarDatos): Observable<Familiar> {
    return this.http.post<Familiar>(this.url, datos);
  }

  actualizar(id: number, datos: FamiliarDatos): Observable<Familiar> {
    return this.http.put<Familiar>(`${this.url}/${id}`, datos);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
