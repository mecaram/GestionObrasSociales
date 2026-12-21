import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroLocalidades, Localidad, LocalidadDatos } from './localidad.model';

@Injectable({ providedIn: 'root' })
export class LocalidadesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/localidades`;

  /** Lista completa para desplegables. Se descarta al modificar localidades. */
  private todos$?: Observable<Localidad[]>;

  listar(filtro: FiltroLocalidades): Observable<Pagina<Localidad>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<Localidad>>(this.url, { params });
  }

  todos(): Observable<Localidad[]> {
    return (this.todos$ ??= this.http
      .get<Localidad[]>(`${this.url}/todos`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idLocalidad: number): Observable<Localidad> {
    return this.http.get<Localidad>(`${this.url}/${idLocalidad}`);
  }

  crear(datos: LocalidadDatos): Observable<Localidad> {
    return this.http.post<Localidad>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idLocalidad: number, datos: LocalidadDatos): Observable<Localidad> {
    return this.http
      .put<Localidad>(`${this.url}/${idLocalidad}`, datos)
      .pipe(tap(() => this.descartarLista()));
  }

  eliminar(idLocalidad: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idLocalidad}`).pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todos$ = undefined;
  }
}
