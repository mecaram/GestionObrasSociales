import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroServicios, Servicio, ServicioDatos } from './servicio.model';

@Injectable({ providedIn: 'root' })
export class ServiciosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/servicios`;

  listar(filtro: FiltroServicios): Observable<Pagina<Servicio>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.idConsultorio) {
      params = params.set('idConsultorio', filtro.idConsultorio);
    }
    return this.http.get<Pagina<Servicio>>(this.url, { params });
  }

  obtener(idServicio: number): Observable<Servicio> {
    return this.http.get<Servicio>(`${this.url}/${idServicio}`);
  }

  crear(datos: ServicioDatos): Observable<Servicio> {
    return this.http.post<Servicio>(this.url, datos);
  }

  actualizar(idServicio: number, datos: ServicioDatos): Observable<Servicio> {
    return this.http.put<Servicio>(`${this.url}/${idServicio}`, datos);
  }

  eliminar(idServicio: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idServicio}`);
  }
}
