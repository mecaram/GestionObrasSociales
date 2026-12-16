import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { Especialidad, EspecialidadDatos, EspecialidadResumen, FiltroEspecialidades } from './especialidad.model';

@Injectable({ providedIn: 'root' })
export class EspecialidadesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/especialidades`;

  /** Lista completa para desplegables (por ejemplo, en Médicos). Se descarta al modificar especialidades. */
  private todas$?: Observable<Especialidad[]>;

  listar(filtro: FiltroEspecialidades): Observable<Pagina<EspecialidadResumen>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<EspecialidadResumen>>(this.url, { params });
  }

  todas(): Observable<Especialidad[]> {
    return (this.todas$ ??= this.http
      .get<Especialidad[]>(`${this.url}/todas`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idEspecialidad: number): Observable<EspecialidadResumen> {
    return this.http.get<EspecialidadResumen>(`${this.url}/${idEspecialidad}`);
  }

  crear(datos: EspecialidadDatos): Observable<EspecialidadResumen> {
    return this.http.post<EspecialidadResumen>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idEspecialidad: number, datos: EspecialidadDatos): Observable<EspecialidadResumen> {
    return this.http
      .put<EspecialidadResumen>(`${this.url}/${idEspecialidad}`, datos)
      .pipe(tap(() => this.descartarLista()));
  }

  eliminar(idEspecialidad: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idEspecialidad}`).pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todas$ = undefined;
  }
}
