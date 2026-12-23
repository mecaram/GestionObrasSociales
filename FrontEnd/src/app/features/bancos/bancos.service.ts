import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { parametrosDeListado } from '../../shared/orden/orden-listado';
import { Pagina } from '../../shared/pagina';
import { Banco, BancoDatos, FiltroBancos } from './banco.model';

@Injectable({ providedIn: 'root' })
export class BancosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/bancos`;

  listar(filtro: FiltroBancos): Observable<Pagina<Banco>> {
    let params = parametrosDeListado(filtro);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<Banco>>(this.url, { params });
  }

  obtener(idBanco: number): Observable<Banco> {
    return this.http.get<Banco>(`${this.url}/${idBanco}`);
  }

  crear(datos: BancoDatos): Observable<Banco> {
    return this.http.post<Banco>(this.url, datos);
  }

  actualizar(idBanco: number, datos: BancoDatos): Observable<Banco> {
    return this.http.put<Banco>(`${this.url}/${idBanco}`, datos);
  }

  eliminar(idBanco: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idBanco}`);
  }
}
