import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Beneficiario, BeneficiarioDatos, FiltroBeneficiarios } from './beneficiario.model';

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
    for (const adhesion of ['obraSocial', 'sindicato', 'panteon'] as const) {
      if (filtro[adhesion]) {
        params = params.set(adhesion, true);
      }
    }
    if (filtro.repetidos) {
      params = params.set('repetidos', true);
    }
    return this.http.get<Pagina<Beneficiario>>(this.url, { params });
  }

  obtener(idBeneficiario: number): Observable<Beneficiario> {
    return this.http.get<Beneficiario>(this.urlDe(idBeneficiario));
  }

  crear(datos: BeneficiarioDatos): Observable<Beneficiario> {
    return this.http.post<Beneficiario>(this.url, datos);
  }

  actualizar(idBeneficiario: number, datos: BeneficiarioDatos): Observable<Beneficiario> {
    return this.http.put<Beneficiario>(this.urlDe(idBeneficiario), datos);
  }

  eliminar(idBeneficiario: number): Observable<void> {
    return this.http.delete<void>(this.urlDe(idBeneficiario));
  }

  private urlDe(idBeneficiario: number): string {
    return `${this.url}/${idBeneficiario}`;
  }
}
