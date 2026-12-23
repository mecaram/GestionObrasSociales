import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroGastosCompartidos, GastoCompartido, GastoCompartidoDatos } from './gasto-compartido.model';

@Injectable({ providedIn: 'root' })
export class GastosCompartidosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/gastos-compartidos`;

  listar(filtro: FiltroGastosCompartidos): Observable<Pagina<GastoCompartido>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.idConsultorio) {
      params = params.set('idConsultorio', filtro.idConsultorio);
    }
    if (filtro.anio) {
      params = params.set('anio', filtro.anio);
    }
    return this.http.get<Pagina<GastoCompartido>>(this.url, { params });
  }

  /** Años con gastos cargados, para el filtro. */
  anios(): Observable<number[]> {
    return this.http.get<number[]>(`${this.url}/anios`);
  }

  obtener(idGastoCompartido: number): Observable<GastoCompartido> {
    return this.http.get<GastoCompartido>(`${this.url}/${idGastoCompartido}`);
  }

  crear(datos: GastoCompartidoDatos): Observable<GastoCompartido> {
    return this.http.post<GastoCompartido>(this.url, datos);
  }

  actualizar(idGastoCompartido: number, datos: GastoCompartidoDatos): Observable<GastoCompartido> {
    return this.http.put<GastoCompartido>(`${this.url}/${idGastoCompartido}`, datos);
  }

  eliminar(idGastoCompartido: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idGastoCompartido}`);
  }
}
