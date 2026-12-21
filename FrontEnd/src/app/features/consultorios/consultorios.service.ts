import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Consultorio, ConsultorioDatos, FiltroConsultorios } from './consultorio.model';

@Injectable({ providedIn: 'root' })
export class ConsultoriosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/consultorios`;

  listar(filtro: FiltroConsultorios): Observable<Pagina<Consultorio>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<Consultorio>>(this.url, { params });
  }

  /** Todos los consultorios, para listas desplegables. */
  todos(): Observable<Consultorio[]> {
    return this.http.get<Consultorio[]>(`${this.url}/todos`);
  }

  obtener(idConsultorio: number): Observable<Consultorio> {
    return this.http.get<Consultorio>(`${this.url}/${idConsultorio}`);
  }

  crear(datos: ConsultorioDatos): Observable<Consultorio> {
    return this.http.post<Consultorio>(this.url, datos);
  }

  actualizar(idConsultorio: number, datos: ConsultorioDatos): Observable<Consultorio> {
    return this.http.put<Consultorio>(`${this.url}/${idConsultorio}`, datos);
  }

  eliminar(idConsultorio: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idConsultorio}`);
  }
}
