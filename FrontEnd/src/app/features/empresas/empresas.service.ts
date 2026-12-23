import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { parametrosDeListado } from '../../shared/orden/orden-listado';
import { Pagina } from '../../shared/pagina';
import { Empresa, EmpresaDatos, FiltroEmpresas } from './empresa.model';

@Injectable({ providedIn: 'root' })
export class EmpresasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/empresas`;

  listar(filtro: FiltroEmpresas): Observable<Pagina<Empresa>> {
    let params = parametrosDeListado(filtro);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.idLocalidad) {
      params = params.set('idLocalidad', filtro.idLocalidad);
    }
    return this.http.get<Pagina<Empresa>>(this.url, { params });
  }

  obtener(idEmpresa: number): Observable<Empresa> {
    return this.http.get<Empresa>(`${this.url}/${idEmpresa}`);
  }

  crear(datos: EmpresaDatos): Observable<Empresa> {
    return this.http.post<Empresa>(this.url, datos);
  }

  actualizar(idEmpresa: number, datos: EmpresaDatos): Observable<Empresa> {
    return this.http.put<Empresa>(`${this.url}/${idEmpresa}`, datos);
  }

  eliminar(idEmpresa: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idEmpresa}`);
  }
}
