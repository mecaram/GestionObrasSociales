import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Beneficiario, BeneficiarioCrear, BeneficiarioDatos, FiltroBeneficiarios } from './beneficiario.model';

@Injectable({ providedIn: 'root' })
export class BeneficiariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/beneficiarios`;

  listar(filtro: FiltroBeneficiarios): Observable<Pagina<Beneficiario>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.tipo) {
      params = params.set('tipo', filtro.tipo);
    }
    return this.http.get<Pagina<Beneficiario>>(this.url, { params });
  }

  obtener(nroDoc: string): Observable<Beneficiario> {
    return this.http.get<Beneficiario>(this.urlDe(nroDoc));
  }

  crear(datos: BeneficiarioCrear): Observable<Beneficiario> {
    return this.http.post<Beneficiario>(this.url, datos);
  }

  actualizar(nroDoc: string, datos: BeneficiarioDatos): Observable<Beneficiario> {
    return this.http.put<Beneficiario>(this.urlDe(nroDoc), datos);
  }

  eliminar(nroDoc: string): Observable<void> {
    return this.http.delete<void>(this.urlDe(nroDoc));
  }

  private urlDe(nroDoc: string): string {
    return `${this.url}/${encodeURIComponent(nroDoc)}`;
  }
}
