import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Cuenta, CuentaDatos, FiltroCuentas } from './cuenta.model';

@Injectable({ providedIn: 'root' })
export class CuentasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/cuentas`;

  listar(filtro: FiltroCuentas): Observable<Pagina<Cuenta>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.grupo?.trim()) {
      params = params.set('grupo', filtro.grupo.trim());
    }
    return this.http.get<Pagina<Cuenta>>(this.url, { params });
  }

  /** Grupos ya usados, para el filtro y las sugerencias. */
  grupos(): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/grupos`);
  }

  /** Todas las cuentas, para listas desplegables. */
  todas(): Observable<Cuenta[]> {
    return this.http.get<Cuenta[]>(`${this.url}/todas`);
  }

  obtener(idCuenta: number): Observable<Cuenta> {
    return this.http.get<Cuenta>(`${this.url}/${idCuenta}`);
  }

  crear(datos: CuentaDatos): Observable<Cuenta> {
    return this.http.post<Cuenta>(this.url, datos);
  }

  actualizar(idCuenta: number, datos: CuentaDatos): Observable<Cuenta> {
    return this.http.put<Cuenta>(`${this.url}/${idCuenta}`, datos);
  }

  eliminar(idCuenta: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idCuenta}`);
  }
}
